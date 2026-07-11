from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models.users import db, Client
from app.models.schedule import Schedule, Booking, BookingStatus
import app.models.subscriptions as sub
import app.models.interactions as inter
from app.routes.users import roles_required
from datetime import datetime, timedelta

reception_bp = Blueprint('reception', __name__, url_prefix='/api')

# ========================================================
# BE-23: ЗАПИС КЛІЄНТА НА ЗАНЯТТЯ (BOOKING)
# ========================================================
@reception_bp.route('/bookings', methods=['POST'])
@jwt_required()
def create_booking_v2():
    current_uid = int(get_jwt_identity())
    client = Client.query.filter_by(user_id=current_uid).first()
    if not client:
        return jsonify({"error": "Доступ лише для клієнтів"}), 403

    data = request.get_json() or {}
    schedule_id = data.get('schedule_id')
    s = Schedule.query.get_or_404(schedule_id)

    # 1. Перевірка місткості
    booked_count = Booking.query.filter_by(schedule_id=s.id).count()
    if booked_count >= s.capacity:
        return jsonify({"error": "Немає вільних місць"}), 409

    # 2. Перевірка на повторне бронювання (UNIQUE)
    already = Booking.query.filter_by(client_id=client.id, schedule_id=s.id).first()
    if already:
        return jsonify({"error": "Ви вже записані на це заняття"}), 409

    # 3. Перевірка активного абонементу (Критерій BE-23)
    m_class = getattr(sub, 'ClientMembership', getattr(sub, 'Membership', None))
    m_status = getattr(sub, 'MembershipStatus', None)
    
    active_m = m_class.query.filter_by(client_id=client.id, status=m_status.active).first() if m_class else None
    if not active_m or active_m.end_date < datetime.utcnow().date():
        return jsonify({"error": "У вас немає активного абонемента"}), 402

    if active_m.visits_left is not None and active_m.visits_left <= 0:
        return jsonify({"error": "На вашому абонементі закінчилися візити"}), 402

    # Успішний booking зменшує visits_left на 1
    if active_m.visits_left is not None:
        active_m.visits_left -= 1

    new_booking = Booking(client_id=client.id, schedule_id=s.id, status=BookingStatus.confirmed)
    db.session.add(new_booking)
    db.session.commit()
    return jsonify({"message": "Заняття успішно заброньовано"}), 201


@reception_bp.route('/bookings/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_booking(id):
    b = Booking.query.get_or_404(id)
    s = b.schedule

    # Критерій приймання: Скасування клієнтом не пізніше ніж за 2 години до початку
    now = datetime.utcnow()
    class_datetime = datetime.combine(s.date, s.start_time)
    if class_datetime - now < timedelta(hours=2):
        return jsonify({"error": "Скасування неможливе: до заняття залишилось менше 2 годин!"}), 400

    # Повертаємо візит на лімітований абонемент при скасуванні
    current_uid = int(get_jwt_identity())
    client = Client.query.filter_by(user_id=current_uid).first()
    m_class = getattr(sub, 'ClientMembership', getattr(sub, 'Membership', None))
    m_status = getattr(sub, 'MembershipStatus', None)
    if client and m_class:
        active_m = m_class.query.filter_by(client_id=client.id, status=m_status.active).first()
        if active_m and active_m.visits_left is not None:
            active_m.visits_left += 1

    db.session.delete(b)
    db.session.commit()
    return jsonify({"message": "Бронювання скасовано, візит повернуто"}), 200


# ========================================================
# BE-24: CHECK-IN / CHECK-OUT ВІДВІДУВАННЯ ЗАЛУ
# ========================================================
@reception_bp.route('/attendance/check-in', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager')
def gym_check_in():
    data = request.get_json() or {}
    client_id = data.get('client_id')
    
    # 1. Перевірка наявності активного абонементу
    m_class = getattr(sub, 'ClientMembership', getattr(sub, 'Membership', None))
    m_status = getattr(sub, 'MembershipStatus', None)
    active_m = m_class.query.filter_by(client_id=client_id, status=m_status.active).first() if m_class else None
    
    if not active_m or active_m.end_date < datetime.utcnow().date():
        return jsonify({"error": "Вхід заборонено: немає активного абонементу"}), 402

    # 2. Критерій приймання: Одночасно не може бути двох відкритих відвідувань
    log_class = getattr(inter, 'AttendanceLog', getattr(inter, 'Attendance', None))
    open_visit = log_class.query.filter_by(client_id=client_id).filter(log_class.check_out_time == None).first() if log_class else None
    if open_visit:
        return jsonify({"error": "У клієнта вже є відкритий візит без check-out!"}), 400

    new_log = log_class(client_id=client_id, check_in_time=datetime.utcnow())
    db.session.add(new_log)
    db.session.commit()
    return jsonify({"message": "Прихід зафіксовано", "attendance_id": new_log.id}), 200


@reception_bp.route('/attendance/check-out', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager')
def gym_check_out():
    data = request.get_json() or {}
    attendance_id = data.get('attendance_id')
    
    log_class = getattr(inter, 'AttendanceLog', getattr(inter, 'Attendance', None))
    log = log_class.query.get_or_404(attendance_id)
    
    log.check_out_time = datetime.utcnow()
    db.session.commit()
    return jsonify({"message": "Успішний check-out, візит закрито"}), 200


# ========================================================
# BE-25: ПОЗНАЧЕННЯ ВІДВІДУВАНОСТІ (ATTENDED / NO_SHOW)
# ========================================================
@reception_bp.route('/bookings/<int:booking_id>/status', methods=['PATCH'])
@jwt_required()
def patch_booking_status_v2(booking_id):
    booking = Booking.query.get_or_404(booking_id)
    s = booking.schedule
    claims = get_jwt()
    
    data = request.get_json() or {}
    new_status_str = data.get('status') # 'attended', 'no_show', 'cancelled'

    # Критерій приймання: Змінити статус завершеного заняття заднім числом можна лише admin
    is_completed = getattr(s, 'status', None) == 'completed' or datetime.combine(s.date, s.end_time) < datetime.utcnow()
    if is_completed and claims.get("role") != UserRole.admin.value:
        return jsonify({"error": "Редагувати статус завершеного заняття заднім числом може лише admin!"}), 403

    if new_status_str not in ['attended', 'no_show', 'cancelled']:
        return jsonify({"error": "Недозволений статус"}), 400

    booking.status = BookingStatus[new_status_str]
    db.session.commit()
    return jsonify({"message": "Статус відвідування оновлено тренером"}), 200
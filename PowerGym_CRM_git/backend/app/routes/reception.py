from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models.users import db, Client, Trainer, UserRole
from app.models.schedule import (
    Schedule,
    ScheduleStatus,
    Booking,
    BookingStatus,
    Attendance,
    ClassType,
    GymZone,
)
from app.models.subscriptions import Membership, MembershipStatus
from app.routes.users import roles_required

reception_bp = Blueprint('reception', __name__, url_prefix='/api')


def _serialize_booking(b):
    s = db.session.get(Schedule, b.schedule_id)
    cl = db.session.get(Client, b.client_id)
    trainer = db.session.get(Trainer, s.trainer_id) if s else None
    room = db.session.get(GymZone, s.room_id) if s else None
    ct = db.session.get(ClassType, s.class_type_id) if (s and s.class_type_id) else None

    title = (
        ct.name
        if ct
        else ("Персональне тренування" if (s and s.is_personal) else "Групове заняття")
    )
    trainer_name = (
        f"{trainer.user.first_name or ''} {trainer.user.last_name or ''}".strip()
        or trainer.user.email
        if trainer and trainer.user
        else "-"
    )
    client_name = (
        f"{cl.user.first_name or ''} {cl.user.last_name or ''}".strip()
        or cl.user.email
        if cl and cl.user
        else "-"
    )

    return {
        "id": b.id,
        "schedule_id": b.schedule_id,
        "client_id": b.client_id,
        "client_name": client_name,
        "status": b.status.value,
        "booked_at": b.booked_at.isoformat(),
        "title": title,
        "trainer_id": s.trainer_id if s else None,
        "trainer_name": trainer_name,
        "room_name": room.name if room else "-",
        "date": s.start_time.date().isoformat() if s else None,
        "start_time": s.start_time.strftime("%H:%M") if s else None,
        "end_time": s.end_time.strftime("%H:%M") if s else None,
        "start_datetime": s.start_time.isoformat() if s else None,
    }


# ========================================================
# BE-23: СПИСОК, ЗАПИС ТА СКАСУВАННЯ БРОНЮВАНЬ
# ========================================================
@reception_bp.route('/bookings', methods=['GET', 'POST'])
@jwt_required()
def handle_bookings():
    claims = get_jwt()
    role = claims.get("role")
    current_uid = int(get_jwt_identity())

    if request.method == 'GET':
        schedule_id = request.args.get('schedule_id', type=int)
        client_id = request.args.get('client_id', type=int)

        query = Booking.query
        if role == UserRole.client.value:
            client = Client.query.filter_by(user_id=current_uid).first()
            if not client:
                return jsonify([]), 200
            query = query.filter(Booking.client_id == client.id)
        else:
            if schedule_id:
                query = query.filter(Booking.schedule_id == schedule_id)
            if client_id:
                query = query.filter(Booking.client_id == client_id)
            if role == UserRole.trainer.value:
                trainer = Trainer.query.filter_by(user_id=current_uid).first()
                if trainer:
                    query = query.join(Schedule, Booking.schedule_id == Schedule.id).filter(
                        Schedule.trainer_id == trainer.id
                    )

        bookings = query.order_by(Booking.booked_at.desc()).all()
        return jsonify([_serialize_booking(b) for b in bookings]), 200

    client = Client.query.filter_by(user_id=current_uid).first()
    if not client:
        return jsonify({"error": "Доступ лише для клієнтів"}), 403

    data = request.get_json() or {}
    schedule_id = data.get('schedule_id')
    s = db.session.get(Schedule, schedule_id) if schedule_id else None
    if not s:
        return jsonify({"error": "Заняття не знайдено"}), 404
    if s.status != ScheduleStatus.scheduled:
        return jsonify({"error": "Запис доступний лише на заплановані заняття"}), 400

    booked_count = Booking.query.filter(
        Booking.schedule_id == s.id,
        Booking.status != BookingStatus.cancelled,
    ).count()
    if booked_count >= s.capacity:
        return jsonify({"error": "Немає вільних місць"}), 409

    existing = Booking.query.filter_by(client_id=client.id, schedule_id=s.id).first()
    if existing and existing.status != BookingStatus.cancelled:
        return jsonify({"error": "Ви вже записані на це заняття"}), 409

    active_m = Membership.query.filter_by(
        client_id=client.id,
        status=MembershipStatus.active,
    ).first()
    if not active_m or active_m.end_date < datetime.utcnow().date():
        return jsonify({"error": "У вас немає активного абонемента"}), 402

    if active_m.visits_left is not None and active_m.visits_left <= 0:
        return jsonify({"error": "На вашому абонементі закінчилися візити"}), 402

    if active_m.visits_left is not None:
        active_m.visits_left -= 1

    if existing and existing.status == BookingStatus.cancelled:
        existing.status = BookingStatus.booked
        existing.booked_at = datetime.utcnow()
    else:
        db.session.add(Booking(client_id=client.id, schedule_id=s.id, status=BookingStatus.booked))

    db.session.commit()
    return jsonify({"message": "Заняття успішно заброньовано"}), 201


@reception_bp.route('/bookings/<int:booking_id>', methods=['DELETE'])
@jwt_required()
def delete_booking(booking_id):
    b = db.session.get(Booking, booking_id)
    if not b:
        return jsonify({"error": "Бронювання не знайдено"}), 404

    claims = get_jwt()
    current_uid = int(get_jwt_identity())
    client = db.session.get(Client, b.client_id)

    if claims.get("role") not in ['admin', 'manager'] and (not client or client.user_id != current_uid):
        return jsonify({"error": "Доступ заборонено"}), 403

    s = db.session.get(Schedule, b.schedule_id)
    now = datetime.utcnow()
    if s and claims.get("role") not in ['admin', 'manager'] and (s.start_time - now < timedelta(hours=2)):
        return jsonify({"error": "Скасування неможливе: до заняття залишилось менше 2 годин!"}), 400

    active_m = Membership.query.filter_by(
        client_id=b.client_id,
        status=MembershipStatus.active,
    ).first()
    if active_m and active_m.visits_left is not None and b.status == BookingStatus.booked:
        active_m.visits_left += 1

    db.session.delete(b)
    db.session.commit()
    return jsonify({"message": "Бронювання скасовано, візит повернуто"}), 200


# ========================================================
# BE-24: CHECK-IN / CHECK-OUT ВІДВІДУВАННЯ ЗАЛУ
# ========================================================
@reception_bp.route('/attendance', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def list_attendance():
    logs = Attendance.query.order_by(Attendance.check_in_time.desc()).limit(50).all()
    output = []
    for log in logs:
        cl = db.session.get(Client, log.client_id)
        client_name = (
            f"{cl.user.first_name or ''} {cl.user.last_name or ''}".strip() or cl.user.email
            if cl and cl.user
            else "-"
        )
        output.append({
            "id": log.id,
            "client_id": log.client_id,
            "client_name": client_name,
            "membership_id": log.membership_id,
            "check_in_time": log.check_in_time.isoformat(),
            "check_out_time": log.check_out_time.isoformat() if log.check_out_time else None,
        })
    return jsonify(output), 200


@reception_bp.route('/attendance/check-in', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager')
def gym_check_in():
    data = request.get_json() or {}
    client_id = data.get('client_id')
    if not client_id:
        return jsonify({"error": "client_id обов'язковий"}), 400

    active_m = Membership.query.filter_by(
        client_id=client_id,
        status=MembershipStatus.active,
    ).first()

    if not active_m or active_m.end_date < datetime.utcnow().date():
        return jsonify({"error": "Вхід заборонено: немає активного абонементу"}), 402

    open_visit = Attendance.query.filter(
        Attendance.client_id == client_id,
        Attendance.check_out_time.is_(None),
    ).first()
    if open_visit:
        return jsonify({"error": "У клієнта вже є відкритий візит без check-out!"}), 400

    new_log = Attendance(
        client_id=client_id,
        membership_id=active_m.id,
        check_in_time=datetime.utcnow(),
    )
    db.session.add(new_log)
    db.session.commit()
    return jsonify({"message": "Прихід зафіксовано", "attendance_id": new_log.id}), 200


@reception_bp.route('/attendance/check-out', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager')
def gym_check_out():
    data = request.get_json() or {}
    attendance_id = data.get('attendance_id')
    log = db.session.get(Attendance, attendance_id)
    if not log:
        return jsonify({"error": "Запис відвідування не знайдено"}), 404

    log.check_out_time = datetime.utcnow()
    db.session.commit()
    return jsonify({"message": "Успішний check-out, візит закрито"}), 200


# ========================================================
# BE-25: ПОЗНАЧЕННЯ ВІДВІДУВАНОСТІ (ATTENDED / NO_SHOW)
# ========================================================
@reception_bp.route('/bookings/<int:booking_id>/status', methods=['PATCH'])
@jwt_required()
@roles_required('admin', 'manager', 'trainer')
def patch_booking_status_v2(booking_id):
    booking = db.session.get(Booking, booking_id)
    if not booking:
        return jsonify({"error": "Бронювання не знайдено"}), 404

    s = db.session.get(Schedule, booking.schedule_id)
    claims = get_jwt()

    data = request.get_json() or {}
    new_status_str = data.get('status')

    is_completed = s and (
        s.status == ScheduleStatus.completed or s.end_time < datetime.utcnow()
    )
    if is_completed and claims.get("role") != UserRole.admin.value:
        return jsonify({"error": "Редагувати статус завершеного заняття заднім числом може лише admin!"}), 403

    if new_status_str not in ['attended', 'no_show', 'cancelled', 'booked']:
        return jsonify({"error": "Недозволений статус"}), 400

    booking.status = BookingStatus[new_status_str]
    db.session.commit()
    return jsonify({"message": "Статус відвідування оновлено"}), 200

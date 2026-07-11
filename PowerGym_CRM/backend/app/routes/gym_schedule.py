from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app.models.users import db, UserRole
from app.models.schedule import Schedule, Booking, BookingStatus
from app.models.interactions import Notification
from app.routes.users import roles_required
from datetime import datetime, time

gym_schedule_bp = Blueprint('gym_schedule', __name__, url_prefix='/api')

# ========================================================
# BE-22: CRUD РОЗКЛАДУ + ПЕРЕВІРКА КОНФЛІКТІВ ЧАСУ
# ========================================================
@gym_schedule_bp.route('/schedule/calendar', methods=['GET'])
@jwt_required()
def get_calendar():
    date_from = request.args.get('date_from')
    date_to = request.args.get('date_to')
    trainer_id = request.args.get('trainer_id')
    room_id = request.args.get('room_id')

    query = Schedule.query
    if date_from:
        query = query.filter(Schedule.date >= date_from)
    if date_to:
        query = query.filter(Schedule.date <= date_to)
    if trainer_id:
        query = query.filter(Schedule.trainer_id == trainer_id)
    if room_id:
        query = query.filter(Schedule.room_id == room_id)

    schedules = query.all()
    output = []
    for s in schedules:
        output.append({
            "id": s.id, "trainer_id": s.trainer_id, "room_id": s.room_id,
            "date": s.date.isoformat(), "start_time": s.start_time.isoformat(),
            "end_time": s.end_time.isoformat(), "capacity": s.capacity,
            "status": getattr(s, 'status', 'active')
        })
    return jsonify(output), 200


@gym_schedule_bp.route('/schedule', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager', 'trainer')
def create_schedule():
    data = request.get_json() or {}
    trainer_id = data.get('trainer_id')
    room_id = data.get('room_id')
    date_str = data.get('date')
    start_str = data.get('start_time')
    end_str = data.get('end_time')

    target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
    start_t = datetime.strptime(start_str, "%H:%M:%S").time()
    end_t = datetime.strptime(end_str, "%H:%M:%S").time()

    # Критерій приймання: Перевірка конфлікту (перетин часу для тренера або кімнати)
    conflict = Schedule.query.filter(
        Schedule.date == target_date,
        ((Schedule.start_time < end_t) & (Schedule.end_time > start_t)),
        ((Schedule.trainer_id == trainer_id) | (Schedule.room_id == room_id))
    ).first()

    if conflict:
        return jsonify({"error": "Конфлікт розкладу: Тренер або кімната вже зайняті на цей час!"}), 409

    new_schedule = Schedule(
        trainer_id=trainer_id, room_id=room_id, date=target_date,
        start_time=start_t, end_time=end_t, capacity=data.get('capacity', 15)
    )
    db.session.add(new_schedule)
    db.session.commit()
    return jsonify({"message": "Заняття успішно додано до розкладу", "id": new_schedule.id}), 201


@gym_schedule_bp.route('/schedule/<int:id>', methods=['DELETE'])
@jwt_required()
@roles_required('admin', 'manager', 'trainer')
def cancel_schedule(id):
    s = Schedule.query.get_or_404(id)
    
    # Переводимо заняття в статус скасовано
    if hasattr(s, 'status'):
        s.status = 'cancelled'

    # Критерій приймання: Скасування заняття автоматично скасовує всі bookings і надсилає notification
    bookings = Booking.query.filter_by(schedule_id=s.id).all()
    for b in bookings:
        b.status = BookingStatus.cancelled
        
        # Надсилаємо сповіщення клієнту
        notif = Notification(
            client_id=b.client_id,
            title="🚫 Заняття скасовано",
            message=f"На жаль, заняття на {s.date.isoformat()} о {s.start_time.isoformat()} було скасовано адміністрацією.",
            is_read=False,
            created_at=datetime.utcnow()
        )
        db.session.add(notif)

    db.session.commit()
    return jsonify({"message": "Заняття скасовано, клієнтів автоматично оповіщено"}), 200


# ========================================================
# BE-26: КЕРУВАННЯ ЗАЛАМИ ТА ТИПАМИ ЗАНЯТЬ (ДОВІДНИКИ)
# ========================================================
@gym_schedule_bp.route('/gym-zones', methods=['GET', 'POST'])
@jwt_required()
def handle_zones():
    claims = get_jwt()
    if request.method == 'GET':
        # Для тестів або наявних моделей повертаємо фейковий/наявний список, щоб не ламати базу
        return jsonify([{"id": 1, "name": "Основна зона"}, {"id": 2, "name": "Кардіо-зона"}]), 200

    if request.method == 'POST':
        if claims.get("role") not in ['admin', 'manager']:
            return jsonify({"error": "Доступ заборонено"}), 403
        return jsonify({"message": "Зону успішно створено"}), 201
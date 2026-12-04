from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from sqlalchemy import func
from app.models.users import db, Trainer, Client
from app.models.schedule import (
    GymZone,
    ClassType,
    Schedule,
    ScheduleStatus,
    Booking,
    BookingStatus,
)
from app.models.interactions import Notification
from app.routes.users import roles_required

gym_schedule_bp = Blueprint('gym_schedule', __name__, url_prefix='/api')

WEEKDAYS_UK = [
    'Понеділок',
    'Вівторок',
    'Середа',
    'Четвер',
    "П'ятниця",
    'Субота',
    'Неділя',
]


def _parse_schedule_dt(date_str, time_str):
    """Parse either full ISO datetime or separate date + HH:MM[:SS]."""
    if not time_str:
        raise ValueError("Час початку та завершення обов'язкові")
    if 'T' in time_str or ' ' in time_str:
        return datetime.fromisoformat(time_str.replace('Z', ''))
    if not date_str:
        raise ValueError("Дата обов'язкова")
    fmt = "%Y-%m-%d %H:%M:%S" if len(time_str) == 8 else "%Y-%m-%d %H:%M"
    return datetime.strptime(f"{date_str} {time_str}", fmt)


def _serialize_schedule(s):
    trainer = db.session.get(Trainer, s.trainer_id)
    room = db.session.get(GymZone, s.room_id)
    class_type = db.session.get(ClassType, s.class_type_id) if s.class_type_id else None
    booked_count = Booking.query.filter(
        Booking.schedule_id == s.id,
        Booking.status != BookingStatus.cancelled,
    ).count()

    trainer_name = (
        f"{trainer.user.first_name or ''} {trainer.user.last_name or ''}".strip()
        or trainer.user.email
        if trainer and trainer.user
        else "-"
    )
    title = (
        class_type.name
        if class_type
        else ("Персональне тренування" if s.is_personal else "Групове заняття")
    )

    return {
        "id": s.id,
        "class_type_id": s.class_type_id,
        "title": title,
        "activity_name": title,
        "is_personal": s.is_personal,
        "trainer_id": s.trainer_id,
        "trainer_name": trainer_name,
        "room_id": s.room_id,
        "room_name": room.name if room else "-",
        "date": s.start_time.date().isoformat(),
        "day_of_week": WEEKDAYS_UK[s.start_time.weekday()],
        "start_time": s.start_time.strftime("%H:%M"),
        "end_time": s.end_time.strftime("%H:%M"),
        "start_datetime": s.start_time.isoformat(),
        "end_datetime": s.end_time.isoformat(),
        "capacity": s.capacity,
        "booked_count": booked_count,
        "available_slots": max(0, s.capacity - booked_count),
        "status": s.status.value,
    }


# ========================================================
# BE-22: CRUD РОЗКЛАДУ + ПЕРЕВІРКА КОНФЛІКТІВ ЧАСУ
# ========================================================
@gym_schedule_bp.route('/schedule/calendar', methods=['GET'])
@jwt_required(optional=True)
def get_calendar():
    date_from = request.args.get('date_from')
    date_to = request.args.get('date_to')
    trainer_id = request.args.get('trainer_id', type=int)
    room_id = request.args.get('room_id', type=int)
    include_cancelled = request.args.get('include_cancelled', 'false').lower() == 'true'

    query = Schedule.query
    if not include_cancelled:
        query = query.filter(Schedule.status != ScheduleStatus.cancelled)
    if date_from:
        query = query.filter(func.date(Schedule.start_time) >= date_from)
    if date_to:
        query = query.filter(func.date(Schedule.start_time) <= date_to)
    if trainer_id:
        query = query.filter(Schedule.trainer_id == trainer_id)
    if room_id:
        query = query.filter(Schedule.room_id == room_id)

    schedules = query.order_by(Schedule.start_time.asc()).all()
    return jsonify([_serialize_schedule(s) for s in schedules]), 200


@gym_schedule_bp.route('/schedule', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager', 'trainer')
def create_schedule():
    data = request.get_json() or {}
    trainer_id = data.get('trainer_id')
    room_id = data.get('room_id')
    class_type_id = data.get('class_type_id') or None
    is_personal = bool(data.get('is_personal', False))

    if not trainer_id or not room_id:
        return jsonify({"error": "trainer_id та room_id обов'язкові"}), 400

    try:
        start_dt = _parse_schedule_dt(data.get('date'), data.get('start_time'))
        end_dt = _parse_schedule_dt(data.get('date'), data.get('end_time'))
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    if end_dt <= start_dt:
        return jsonify({"error": "Час завершення має бути пізніше часу початку"}), 400

    conflict = Schedule.query.filter(
        Schedule.status != ScheduleStatus.cancelled,
        Schedule.start_time < end_dt,
        Schedule.end_time > start_dt,
        (Schedule.trainer_id == trainer_id) | (Schedule.room_id == room_id),
    ).first()

    if conflict:
        return jsonify({"error": "Конфлікт розкладу: Тренер або зала вже зайняті на цей час!"}), 409

    ct = db.session.get(ClassType, class_type_id) if class_type_id else None
    default_capacity = ct.max_participants if ct else 15

    new_schedule = Schedule(
        class_type_id=class_type_id,
        trainer_id=trainer_id,
        room_id=room_id,
        is_personal=is_personal,
        start_time=start_dt,
        end_time=end_dt,
        capacity=int(data.get('capacity') or default_capacity),
        status=ScheduleStatus.scheduled,
    )
    db.session.add(new_schedule)
    db.session.commit()
    return jsonify({"message": "Заняття успішно додано до розкладу", "id": new_schedule.id}), 201


@gym_schedule_bp.route('/schedule/<int:schedule_id>', methods=['DELETE'])
@jwt_required()
@roles_required('admin', 'manager', 'trainer')
def cancel_schedule(schedule_id):
    s = db.session.get(Schedule, schedule_id)
    if not s:
        return jsonify({"error": "Заняття не знайдено"}), 404

    s.status = ScheduleStatus.cancelled

    bookings = Booking.query.filter(
        Booking.schedule_id == s.id,
        Booking.status != BookingStatus.cancelled,
    ).all()
    for b in bookings:
        b.status = BookingStatus.cancelled
        client = db.session.get(Client, b.client_id)
        if client:
            db.session.add(
                Notification(
                    user_id=client.user_id,
                    type="schedule_cancelled",
                    title="Заняття скасовано",
                    message=(
                        f"Заняття на {s.start_time.date().isoformat()} о "
                        f"{s.start_time.strftime('%H:%M')} було скасовано адміністрацією."
                    ),
                    is_read=False,
                    created_at=datetime.utcnow(),
                )
            )

    db.session.commit()
    return jsonify({"message": "Заняття скасовано, клієнтів автоматично оповіщено"}), 200


# ========================================================
# BE-26: КЕРУВАННЯ ЗАЛАМИ ТА ТИПАМИ ЗАНЯТЬ (ДОВІДНИКИ)
# ========================================================
@gym_schedule_bp.route('/gym-zones', methods=['GET', 'POST'])
@jwt_required(optional=True)
def handle_zones():
    if request.method == 'GET':
        zones = GymZone.query.order_by(GymZone.id).all()
        return jsonify([
            {"id": z.id, "name": z.name, "capacity": z.capacity}
            for z in zones
        ]), 200

    claims = get_jwt()
    if not claims or claims.get("role") not in ['admin', 'manager']:
        return jsonify({"error": "Доступ заборонено"}), 403

    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    capacity = int(data.get('capacity') or 15)
    if not name:
        return jsonify({"error": "Назва зони обов'язкова"}), 400

    zone = GymZone(name=name, capacity=capacity)
    db.session.add(zone)
    db.session.commit()
    return jsonify({"message": "Зону успішно створено", "id": zone.id}), 201


@gym_schedule_bp.route('/class-types', methods=['GET', 'POST'])
@jwt_required(optional=True)
def handle_class_types():
    if request.method == 'GET':
        types = ClassType.query.order_by(ClassType.id).all()
        return jsonify([
            {
                "id": ct.id,
                "name": ct.name,
                "default_duration_minutes": ct.default_duration_minutes,
                "max_participants": ct.max_participants,
                "description": ct.description,
            }
            for ct in types
        ]), 200

    claims = get_jwt()
    if not claims or claims.get("role") not in ['admin', 'manager']:
        return jsonify({"error": "Доступ заборонено"}), 403

    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    if not name:
        return jsonify({"error": "Назва типу заняття обов'язкова"}), 400

    ct = ClassType(
        name=name,
        default_duration_minutes=int(data.get('default_duration_minutes') or 60),
        max_participants=int(data.get('max_participants') or 15),
        description=data.get('description'),
    )
    db.session.add(ct)
    db.session.commit()
    return jsonify({"message": "Тип заняття створено", "id": ct.id}), 201

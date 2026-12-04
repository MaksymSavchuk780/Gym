from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import func
from app.models.users import db, User, Trainer, Client, UserRole, UserStatus
from app.models.interactions import Review
from app.models.schedule import Schedule, Booking, BookingStatus, ClassType, GymZone
from app.models.programs import ClientProgram

trainers_bp = Blueprint('trainers', __name__, url_prefix='/api/trainers')


# ========================================================
# BE-6: GET /api/trainers (ПУБЛІЧНИЙ СПИСОК)
# ========================================================
@trainers_bp.route('', methods=['GET'])
def get_public_trainers():
    specialization = request.args.get('specialization')
    query = Trainer.query.join(User).filter(User.status == UserStatus.active)

    if specialization:
        query = query.filter(Trainer.specialization.like(f"%{specialization}%"))

    trainers = query.all()
    output = []

    for t in trainers:
        avg_rating, rev_count = db.session.query(
            func.avg(Review.rating),
            func.count(Review.id),
        ).filter(Review.trainer_id == t.id).first()

        output.append({
            "trainer_id": t.id,
            "first_name": t.user.first_name,
            "last_name": t.user.last_name,
            "specialization": t.specialization,
            "experience_years": t.experience_years,
            "bio": t.bio,
            "average_rating": round(float(avg_rating), 1) if avg_rating else None,
            "reviews_count": rev_count or 0,
        })
    return jsonify(output), 200


# ========================================================
# BE-6: GET /api/trainers/<id> (ДЕТАЛІ — ДЛЯ АВТОРИЗОВАНИХ)
# ========================================================
@trainers_bp.route('/<int:trainer_id>', methods=['GET'])
@jwt_required()
def get_trainer_detail(trainer_id):
    trainer = db.session.get(Trainer, trainer_id)
    if not trainer:
        return jsonify({"error": "Тренера не знайдено"}), 404

    return jsonify({
        "trainer_id": trainer.id,
        "email": trainer.user.email,
        "phone": trainer.user.phone,
        "first_name": trainer.user.first_name,
        "last_name": trainer.user.last_name,
        "specialization": trainer.specialization,
        "experience_years": trainer.experience_years,
        "hourly_rate": float(trainer.hourly_rate) if trainer.hourly_rate is not None else 0.0,
        "bio": trainer.bio,
        "certificate_info": trainer.certificate_info,
    }), 200


# ========================================================
# BE-6: PUT /api/trainers/<id> (РЕДАГУВАННЯ)
# ========================================================
@trainers_bp.route('/<int:trainer_id>', methods=['PUT'])
@jwt_required()
def update_trainer(trainer_id):
    trainer = db.session.get(Trainer, trainer_id)
    if not trainer:
        return jsonify({"error": "Тренера не знайдено"}), 404

    claims = get_jwt()
    current_user_id = int(get_jwt_identity())

    if claims.get("role") != UserRole.admin.value and trainer.user_id != current_user_id:
        return jsonify({"error": "Доступ заборонено (можна редагувати лише свій профіль)"}), 403

    data = request.get_json() or {}
    trainer.specialization = data.get('specialization', trainer.specialization)
    trainer.experience_years = data.get('experience_years', trainer.experience_years)
    trainer.bio = data.get('bio', trainer.bio)
    if 'hourly_rate' in data:
        trainer.hourly_rate = data['hourly_rate']

    db.session.commit()
    return jsonify({"message": "Профіль тренера успішно оновлено"}), 200


# ========================================================
# BE-7: РОЗКЛАД ТРЕНЕРА ЗА ПЕРІОД
# ========================================================
@trainers_bp.route('/<int:trainer_id>/schedule', methods=['GET'])
@jwt_required()
def get_trainer_schedule(trainer_id):
    trainer = db.session.get(Trainer, trainer_id)
    if not trainer:
        return jsonify({"error": "Тренера не знайдено"}), 404

    claims = get_jwt()
    current_user_id = int(get_jwt_identity())

    if claims.get("role") not in ['admin', 'manager'] and trainer.user_id != current_user_id:
        return jsonify({"error": "Доступ заборонено"}), 403

    date_from = request.args.get('date_from')
    date_to = request.args.get('date_to')

    query = Schedule.query.filter(Schedule.trainer_id == trainer.id)
    if date_from:
        query = query.filter(func.date(Schedule.start_time) >= date_from)
    if date_to:
        query = query.filter(func.date(Schedule.start_time) <= date_to)

    schedules = query.order_by(Schedule.start_time.asc()).all()
    output = []
    for s in schedules:
        booked_count = Booking.query.filter(
            Booking.schedule_id == s.id,
            Booking.status != BookingStatus.cancelled,
        ).count()
        ct = db.session.get(ClassType, s.class_type_id) if s.class_type_id else None
        room = db.session.get(GymZone, s.room_id)
        output.append({
            "schedule_id": s.id,
            "title": ct.name if ct else ("Персональне тренування" if s.is_personal else "Групове заняття"),
            "room_name": room.name if room else "-",
            "date": s.start_time.date().isoformat(),
            "start_time": s.start_time.strftime("%H:%M"),
            "end_time": s.end_time.strftime("%H:%M"),
            "capacity": s.capacity,
            "booked": booked_count,
            "status": s.status.value,
        })
    return jsonify(output), 200


# ========================================================
# BE-7: КЛІЄНТИ КОНКРЕТНОГО ТРЕНЕРА
# ========================================================
@trainers_bp.route('/<int:trainer_id>/clients', methods=['GET'])
@jwt_required()
def get_trainer_clients(trainer_id):
    trainer = db.session.get(Trainer, trainer_id)
    if not trainer:
        return jsonify({"error": "Тренера не знайдено"}), 404

    claims = get_jwt()
    current_user_id = int(get_jwt_identity())

    if claims.get("role") not in ['admin', 'manager'] and trainer.user_id != current_user_id:
        return jsonify({"error": "Доступ заборонено"}), 403

    booked_clients = (
        db.session.query(Booking.client_id)
        .join(Schedule)
        .filter(Schedule.trainer_id == trainer.id)
        .distinct()
        .all()
    )
    program_clients = (
        db.session.query(ClientProgram.client_id)
        .filter(ClientProgram.trainer_id == trainer.id)
        .distinct()
        .all()
    )

    client_ids = set([c[0] for c in booked_clients] + [p[0] for p in program_clients])
    clients = Client.query.filter(Client.id.in_(client_ids)).all() if client_ids else []

    return jsonify([
        {
            "client_id": cl.id,
            "first_name": cl.user.first_name or "",
            "last_name": cl.user.last_name or "",
            "email": cl.user.email,
            "goal": cl.goal.value if cl.goal else None,
        }
        for cl in clients
    ]), 200


# ========================================================
# BE-11: ВІДГУКИ ПРО ТРЕНЕРА
# ========================================================
@trainers_bp.route('/reviews', methods=['GET', 'POST'])
@jwt_required(optional=True)
def handle_reviews():
    if request.method == 'GET':
        trainer_id = request.args.get('trainer_id')
        if not trainer_id:
            return jsonify({"error": "Параметр trainer_id обов'язковий"}), 400
        reviews = Review.query.filter_by(trainer_id=trainer_id).order_by(Review.created_at.desc()).all()
        output = []
        for r in reviews:
            cl = db.session.get(Client, r.client_id)
            author = (
                f"{cl.user.first_name or ''} {cl.user.last_name or ''}".strip() or "Клієнт"
                if cl and cl.user
                else "Клієнт"
            )
            output.append({
                "id": r.id,
                "author": author,
                "rating": r.rating,
                "comment": r.comment,
                "created_at": r.created_at.isoformat(),
            })
        return jsonify(output), 200

    current_user_id = get_jwt_identity()
    if not current_user_id:
        return jsonify({"error": "Необхідна авторизація"}), 401

    client = Client.query.filter_by(user_id=int(current_user_id)).first()
    if not client:
        return jsonify({"error": "Тільки клієнти можуть залишати відгуки"}), 403

    data = request.get_json() or {}
    trainer_id = data.get('trainer_id')
    schedule_id = data.get('schedule_id')
    rating = data.get('rating')
    comment = data.get('comment', '')

    if not rating or not (1 <= int(rating) <= 5):
        return jsonify({"error": "Рейтинг повинен бути в діапазоні від 1 до 5"}), 400

    booking = Booking.query.filter_by(
        client_id=client.id,
        schedule_id=schedule_id,
        status=BookingStatus.attended,
    ).first()
    if not booking:
        return jsonify({"error": "Ви можете залишити відгук лише після відвідування заняття (status='attended')"}), 400

    new_review = Review(
        client_id=client.id,
        trainer_id=trainer_id,
        schedule_id=schedule_id,
        rating=int(rating),
        comment=comment,
    )
    db.session.add(new_review)
    db.session.commit()
    return jsonify({"message": "Відгук успішно додано", "review_id": new_review.id}), 201

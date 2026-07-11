from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models.users import db, User, Trainer, UserRole, UserStatus
from app.models.interactions import Review
from app.models.schedule import Schedule, Booking
from app.models.programs import ClientProgram
from app.routes.users import roles_required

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
    
    # Критерій приймання: Публічний список не містить приватних полів (email, телефон)
    for t in trainers:
        output.append({
            "trainer_id": t.id,
            "first_name": t.user.first_name,
            "last_name": t.user.last_name,
            "specialization": t.specialization,
            "experience_years": t.experience_years,
            "bio": t.bio
        })
    return jsonify(output), 200

# ========================================================
# BE-6: GET /api/trainers/<id> (ДЕТАЛІ — ДЛЯ АВТОРИЗОВАНИХ)
# ========================================================
@trainers_bp.route('/<int:trainer_id>', methods=['GET'])
@jwt_required()
def get_trainer_detail(trainer_id):
    trainer = Trainer.query.get_or_404(trainer_id)
    return jsonify({
        "trainer_id": trainer.id,
        "email": trainer.user.email,
        "phone": trainer.user.phone,
        "first_name": trainer.user.first_name,
        "last_name": trainer.user.last_name,
        "specialization": trainer.specialization,
        "experience_years": trainer.experience_years,
        "hourly_rate": float(trainer.hourly_rate),
        "bio": trainer.bio
    }), 200

# ========================================================
# BE-6: PUT /api/trainers/<id> (РЕДАГУВАННЯ)
# ========================================================
@trainers_bp.route('/<int:trainer_id>', methods=['PUT'])
@jwt_required()
def update_trainer(trainer_id):
    trainer = Trainer.query.get_or_404(trainer_id)
    claims = get_jwt()
    current_user_id = int(get_jwt_identity())
    
    # Критерій приймання: Тренер може редагувати лише власний профіль, адмін — будь-який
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
    trainer = Trainer.query.get_or_404(trainer_id)
    claims = get_jwt()
    current_user_id = int(get_jwt_identity())
    
    # Критерій: сам тренер (щодо себе) та admin/manager
    if claims.get("role") not in ['admin', 'manager'] and trainer.user_id != current_user_id:
        return jsonify({"error": "Доступ заборонено"}), 403
        
    date_from = request.args.get('date_from')
    date_to = request.args.get('date_to')
    
    query = Schedule.query.filter(Schedule.trainer_id == trainer.id)
    if date_from:
        query = query.filter(Schedule.date >= date_from)
    if date_to:
        query = query.filter(Schedule.date <= date_to)
        
    # Критерій: відсортований за start_time, включає заповненість
    schedules = query.order_by(Schedule.start_time).all()
    output = []
    for s in schedules:
        booked_count = Booking.query.filter_by(schedule_id=s.id).count()
        output.append({
            "schedule_id": s.id,
            "date": s.date.isoformat(),
            "start_time": s.start_time.isoformat(),
            "end_time": s.end_time.isoformat(),
            "capacity": s.capacity,
            "booked": booked_count,
            "class_type": s.class_type.value if s.class_type else None
        })
    return jsonify(output), 200

# ========================================================
# BE-7: КЛІЄНТИ КОНКРЕТНОГО ТРЕНЕРА
# ========================================================
@trainers_bp.route('/<int:trainer_id>/clients', methods=['GET'])
@jwt_required()
def get_trainer_clients(trainer_id):
    trainer = Trainer.query.get_or_404(trainer_id)
    claims = get_jwt()
    current_user_id = int(get_jwt_identity())
    
    if claims.get("role") not in ['admin', 'manager'] and trainer.user_id != current_user_id:
        return jsonify({"error": "Доступ заборонено"}), 403

    # Унікальні клієнти через записи до тренера
    booked_clients = db.session.query(Booking.client_id).join(Schedule).filter(Schedule.trainer_id == trainer.id).distinct().all()
    # Унікальні клієнти через призначені програми
    program_clients = db.session.query(ClientProgram.client_id).filter(ClientProgram.trainer_id == trainer.id).distinct().all()
    
    client_ids = set([c[0] for c in booked_clients] + [p[0] for p in program_clients])
    
    from app.models.users import Client
    clients = Client.query.filter(Client.id.in_(client_ids)).all() if client_ids else []
    
    output = []
    for cl in clients:
        output.append({
            "client_id": cl.id,
            "first_name": cl.user.first_name,
            "last_name": cl.user.last_name,
            "email": cl.user.email
        })
    return jsonify(output), 200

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
        reviews = Review.query.filter_by(trainer_id=trainer_id).all()
        output = []
        for r in reviews:
            output.append({"id": r.id, "rating": r.rating, "comment": r.comment, "created_at": r.created_at.isoformat()})
        return jsonify(output), 200

    # POST — створення відгуку клієнтом
    current_user_id = get_jwt_identity()
    if not current_user_id:
        return jsonify({"error": "Необхідна авторизація"}), 401
        
    from app.models.users import Client
    client = Client.query.filter_by(user_id=int(current_user_id)).first()
    if not client:
        return jsonify({"error": "Тільки клієнти можуть залишати відгуки"}), 403
        
    data = request.get_json() or {}
    trainer_id = data.get('trainer_id')
    schedule_id = data.get('schedule_id')
    rating = data.get('rating')
    comment = data.get('comment', '')
    
    # Валідація рейтингу 1-5 за ТЗ
    if not rating or not (1 <= int(rating) <= 5):
        return jsonify({"error": "Рейтинг повинен бути в діапазоні від 1 до 5"}), 400
        
    # Критерій приймання: Створити відгук можна лише якщо клієнт мав status='attended' на відповідному schedule_id
    from app.models.schedule import BookingStatus
    booking = Booking.query.filter_by(client_id=client.id, schedule_id=schedule_id, status=BookingStatus.attended).first()
    if not booking:
        return jsonify({"error": "Ви можете залишити відгук лише після відвідування заняття (status='attended')"}), 400
        
    new_review = Review(client_id=client.id, trainer_id=trainer_id, schedule_id=schedule_id, rating=rating, comment=comment)
    db.session.add(new_review)
    db.session.commit()
    return jsonify({"message": "Відгук успішно додано", "review_id": new_review.id}), 201
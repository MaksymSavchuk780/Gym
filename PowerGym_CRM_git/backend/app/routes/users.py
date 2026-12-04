from functools import wraps
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity
from app.models.users import db, User, Client, Trainer, UserRole, UserStatus
from app.models.subscriptions import Membership, MembershipStatus, MembershipType
from app.models.interactions import Notification
from app import bcrypt

users_bp = Blueprint('users', __name__, url_prefix='/api/users')


# ========================================================
# BE-4: ДЕКОРАТОР ПЕРЕВІРКИ РОЛЕЙ
# ========================================================
def roles_required(*roles):
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            claims = get_jwt()
            user_role = claims.get("role")
            if user_role not in roles:
                return jsonify({"error": "Доступ заборонено (Недостатньо прав ролі)"}), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator


# ========================================================
# BE-5: GET /api/users (СПИСОК, ПАГІНАЦІЯ, ПОШУК, СОРТУВАННЯ)
# ========================================================
@users_bp.route('', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def get_users():
    role = request.args.get('role')
    status = request.args.get('status')
    search = request.args.get('search')
    sort_by = request.args.get('sort_by') or 'id'
    sort_order = request.args.get('sort_order', 'asc')
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)

    query = User.query

    if role:
        query = query.filter(User.role == role)
    if status:
        query = query.filter(User.status == status)
    if search:
        query = query.filter(
            (User.first_name.like(f"%{search}%"))
            | (User.last_name.like(f"%{search}%"))
            | (User.email.like(f"%{search}%"))
        )

    sort_map = {
        'id': User.id,
        'email': User.email,
        'role': User.role,
        'first_name': User.first_name,
        'last_name': User.last_name,
        'status': User.status,
        'created_at': User.created_at,
    }
    sort_col = sort_map.get(sort_by, User.id)
    query = query.order_by(sort_col.desc() if sort_order == 'desc' else sort_col.asc())

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    items = []
    for u in pagination.items:
        items.append({
            "id": u.id,
            "email": u.email,
            "role": u.role.value,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "phone": u.phone,
            "status": u.status.value,
            "client_id": u.client_profile.id if u.client_profile else None,
            "trainer_id": u.trainer_profile.id if u.trainer_profile else None,
            "created_at": u.created_at.isoformat() if u.created_at else None,
        })

    return jsonify({
        "items": items,
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
        "total_pages": pagination.pages or 1,
    }), 200


# ========================================================
# BE-5: POST /api/users (СТВОРЕННЯ ПЕРСОНАЛУ ТА КЛІЄНТІВ АДМІНОМ)
# ========================================================
@users_bp.route('', methods=['POST'])
@jwt_required()
@roles_required('admin')
def create_user():
    data = request.get_json() or {}
    email = data.get('email')
    password = data.get('password') or 'default123'
    role_str = data.get('role')

    if not email or not role_str:
        return jsonify({"error": "Email та роль обов'язкові"}), 400

    if role_str not in [r.value for r in UserRole]:
        return jsonify({"error": "Невірна роль користувача"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email вже використовується"}), 409

    try:
        password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
        role_enum = UserRole[role_str]

        new_user = User(
            email=email,
            password_hash=password_hash,
            role=role_enum,
            first_name=data.get('first_name', ''),
            last_name=data.get('last_name', ''),
            phone=data.get('phone'),
            status=UserStatus.active,
        )
        db.session.add(new_user)
        db.session.flush()

        if role_enum == UserRole.trainer:
            db.session.add(
                Trainer(
                    user_id=new_user.id,
                    specialization=data.get('specialization', 'Загальна'),
                    experience_years=data.get('experience_years', 0),
                    hourly_rate=data.get('hourly_rate', 0.00),
                    bio=data.get('bio'),
                )
            )
        elif role_enum == UserRole.client:
            db.session.add(Client(user_id=new_user.id))

        db.session.commit()
        return jsonify({"message": "Користувач успішно створений", "user_id": new_user.id}), 201
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Помилка при створенні користувача"}), 500


# ========================================================
# BE-5: PATCH /api/users/<id>/status & DELETE (SOFT DELETE)
# ========================================================
@users_bp.route('/<int:user_id>/status', methods=['PATCH'])
@jwt_required()
@roles_required('admin', 'manager')
def update_user_status(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "Користувача не знайдено"}), 404

    data = request.get_json() or {}
    status_str = data.get('status')
    if status_str not in [s.value for s in UserStatus]:
        return jsonify({"error": "Невірний статус користувача"}), 400

    user.status = UserStatus[status_str]
    db.session.commit()
    return jsonify({"message": "Статус користувача оновлено", "status": user.status.value}), 200


@users_bp.route('/<int:user_id>', methods=['DELETE'])
@jwt_required()
@roles_required('admin')
def soft_delete_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "Користувача не знайдено"}), 404
    user.status = UserStatus.archived
    db.session.commit()
    return jsonify({"message": "Користувача переведено в архів (soft-delete)"}), 200


# ========================================================
# СПИСОК КЛІЄНТІВ ДЛЯ ПЕРСОНАЛУ (РЕЦЕПЦІЯ / АБОНЕМЕНТИ / ПРОГРАМИ)
# ========================================================
@users_bp.route('/clients', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager', 'trainer')
def list_clients():
    clients = Client.query.join(User).filter(User.status == UserStatus.active).all()
    output = []
    for cl in clients:
        active_m = Membership.query.filter(
            Membership.client_id == cl.id,
            Membership.status.in_([MembershipStatus.active, MembershipStatus.frozen]),
        ).order_by(Membership.id.desc()).first()
        tariff = db.session.get(MembershipType, active_m.membership_type_id) if active_m else None
        output.append({
            "client_id": cl.id,
            "user_id": cl.user_id,
            "email": cl.user.email,
            "first_name": cl.user.first_name or "",
            "last_name": cl.user.last_name or "",
            "phone": cl.user.phone,
            "goal": cl.goal.value if cl.goal else None,
            "active_membership": {
                "id": active_m.id,
                "name": tariff.name if tariff else "Абонемент",
                "status": active_m.status.value,
                "end_date": active_m.end_date.isoformat(),
                "visits_left": active_m.visits_left,
            } if active_m else None,
        })
    return jsonify(output), 200


# ========================================================
# СПОВІЩЕННЯ ПОТОЧНОГО КОРИСТУВАЧА
# ========================================================
@users_bp.route('/notifications', methods=['GET'])
@jwt_required()
def get_my_notifications():
    uid = int(get_jwt_identity())
    items = Notification.query.filter_by(user_id=uid).order_by(Notification.created_at.desc()).limit(50).all()
    return jsonify([
        {
            "id": n.id,
            "type": n.type,
            "title": n.title,
            "message": n.message,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in items
    ]), 200


@users_bp.route('/notifications/<int:notif_id>/read', methods=['PATCH'])
@jwt_required()
def mark_notification_read(notif_id):
    uid = int(get_jwt_identity())
    notif = db.session.get(Notification, notif_id)
    if not notif or notif.user_id != uid:
        return jsonify({"error": "Сповіщення не знайдено"}), 404
    notif.is_read = True
    db.session.commit()
    return jsonify({"message": "Сповіщення позначено як прочитане"}), 200

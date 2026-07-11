from functools import wraps
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app.models.users import db, User, Trainer, UserRole, UserStatus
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
# BE-5: GET /api/users (СПИСОК, ПАГІНАЦІЯ, ПОШУК)
# ========================================================
@users_bp.route('', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def get_users():
    role = request.args.get('role')
    status = request.args.get('status')
    search = request.args.get('search')
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)

    query = User.query

    if role:
        query = query.filter(User.role == role)
    if status:
        query = query.filter(User.status == status)
    if search:
        query = query.filter(
            (User.first_name.like(f"%{search}%")) | 
            (User.last_name.like(f"%{search}%")) | 
            (User.email.like(f"%{search}%"))
        )

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    
    items = []
    for u in pagination.items:
        items.append({
            "id": u.id,
            "email": u.email,
            "role": u.role.value,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "status": u.status.value
        })

    return jsonify({
        "items": items,
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages
    }), 200

# ========================================================
# BE-5: POST /api/users (СТВОРЕННЯ ПЕРСОНАЛУ АДМІНОМ)
# ========================================================
@users_bp.route('', methods=['POST'])
@jwt_required()
@roles_required('admin')
def create_user():
    data = request.get_json() or {}
    email = data.get('email')
    password = data.get('password', 'default123')
    role_str = data.get('role')

    if not email or not role_str:
        return jsonify({"error": "Email та роль обов'язкові"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email вже використовується"}), 409

    try:
        password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
        
        new_user = User(
            email=email,
            password_hash=password_hash,
            role=UserRole[role_str],
            first_name=data.get('first_name', ''),
            last_name=data.get('last_name', ''),
            status=UserStatus.active
        )
        db.session.add(new_user)
        db.session.flush()

        if new_user.role == UserRole.trainer:
            new_trainer = Trainer(
                user_id=new_user.id,
                specialization=data.get('specialization', 'Загальна'),
                experience_years=data.get('experience_years', 0),
                hourly_rate=data.get('hourly_rate', 0.00)
            )
            db.session.add(new_trainer)

        db.session.commit()
        return jsonify({"message": "Користувач успішно створений", "user_id": new_user.id}), 201
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Помилка при створенні користувача"}), 500

# ========================================================
# BE-5: DELETE /api/users/<id> (SOFT DELETE)
# ========================================================
@users_bp.route('/<int:user_id>', methods=['DELETE'])
@jwt_required()
@roles_required('admin')
def soft_delete_user(user_id):
    user = User.query.get_or_404(user_id)
    user.status = UserStatus.archived
    db.session.commit()
    return jsonify({"message": "Користувача переведено в архів (soft-delete)"}), 200
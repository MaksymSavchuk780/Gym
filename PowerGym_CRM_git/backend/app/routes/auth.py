import os
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    jwt_required,
    get_jwt_identity,
    get_jwt,
    create_access_token,
    create_refresh_token,
)
from app.models.users import (
    db,
    User,
    Client,
    Trainer,
    UserRole,
    UserStatus,
    ClientGoal,
    TokenBlocklist,
)
from app import bcrypt

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


def _serialize_user_profile(user):
    """Build full /me user payload including client or trainer profile."""
    res = {
        "id": user.id,
        "email": user.email,
        "role": user.role.value,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "phone": user.phone,
        "status": user.status.value,
    }

    if user.role == UserRole.client and user.client_profile:
        cp = user.client_profile
        res["client_id"] = cp.id
        res["client_profile"] = {
            "id": cp.id,
            "height_cm": cp.height_cm,
            "weight_kg": float(cp.weight_kg) if cp.weight_kg is not None else None,
            "emergency_contact": cp.emergency_contact,
            "health_notes": cp.health_notes,
            "goal": cp.goal.value if cp.goal else None,
        }
    elif user.role == UserRole.trainer and user.trainer_profile:
        tp = user.trainer_profile
        res["trainer_id"] = tp.id
        res["trainer_profile"] = {
            "id": tp.id,
            "specialization": tp.specialization,
            "experience_years": tp.experience_years,
            "hourly_rate": float(tp.hourly_rate) if tp.hourly_rate is not None else 0.0,
            "bio": tp.bio,
            "certificate_info": tp.certificate_info,
        }

    return res


# ========================================================
# BE-2: РЕЄСТРАЦІЯ КОРИСТУВАЧІВ (З ВАЛІДАЦІЄЮ РОЛЕЙ)
# ========================================================
@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    email = data.get('email')
    password = data.get('password')
    requested_role_str = data.get('role', 'client')
    secret_key = data.get('secret_key')

    if not email or not password:
        return jsonify({"error": "Email та password обов'язкові"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Користувач з таким email вже існує"}), 409

    if requested_role_str == 'admin':
        expected_key = os.getenv('ADMIN_REGISTRATION_KEY', '123!"№456;%:PoE')
        if secret_key == expected_key:
            final_role = UserRole.admin
        else:
            return jsonify({"error": "Неправильний секретний ключ для створення адміністратора"}), 403
    elif requested_role_str == 'trainer':
        final_role = UserRole.trainer
    elif requested_role_str == 'manager':
        final_role = UserRole.manager
    else:
        final_role = UserRole.client

    try:
        password_hash = bcrypt.generate_password_hash(password).decode('utf-8')

        new_user = User(
            email=email,
            password_hash=password_hash,
            role=final_role,
            first_name=data.get('first_name', ''),
            last_name=data.get('last_name', ''),
            phone=data.get('phone'),
            status=UserStatus.active,
        )
        db.session.add(new_user)
        db.session.flush()

        if final_role == UserRole.client:
            db.session.add(Client(user_id=new_user.id))
        elif final_role == UserRole.trainer:
            db.session.add(
                Trainer(
                    user_id=new_user.id,
                    specialization=data.get('specialization', 'Загальна спеціалізація'),
                    experience_years=data.get('experience_years', 0),
                    hourly_rate=data.get('hourly_rate', 0.00),
                )
            )

        db.session.commit()
        return jsonify({"message": "Реєстрація успішна", "role": final_role.value}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Помилка сервера при реєстрації: {str(e)}"}), 500


# ========================================================
# BE-2: ЛОГІН ЧЕРЕЗ JWT
# ========================================================
@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = data.get('email')
    password = data.get('password')

    if not email or not password:
        return jsonify({"error": "Email та пароль обов'язкові"}), 400

    user = User.query.filter_by(email=email).first()

    if not user or not bcrypt.check_password_hash(user.password_hash, password):
        return jsonify({"error": "Невірний email або пароль"}), 401

    if user.status in [UserStatus.blocked, UserStatus.archived]:
        return jsonify({"error": "Ваш обліковий запис деактивовано або заблоковано"}), 403

    additional_claims = {"role": user.role.value, "user_id": user.id}
    access_token = create_access_token(identity=str(user.id), additional_claims=additional_claims)
    refresh_token = create_refresh_token(identity=str(user.id))

    return jsonify({
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": {
            "id": user.id,
            "email": user.email,
            "role": user.role.value,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "client_id": user.client_profile.id if user.client_profile else None,
            "trainer_id": user.trainer_profile.id if user.trainer_profile else None,
        },
    }), 200


# ========================================================
# BE-3: REFRESH ТОКЕНА
# ========================================================
@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    user_id = get_jwt_identity()
    user = db.session.get(User, int(user_id))

    if not user or user.status != UserStatus.active:
        return jsonify({"error": "Обліковий запис неактивний"}), 401

    additional_claims = {"role": user.role.value, "user_id": user.id}
    new_access_token = create_access_token(identity=str(user.id), additional_claims=additional_claims)
    return jsonify({"access_token": new_access_token}), 200


# ========================================================
# BE-3: LOGOUT (ІНВАЛІДАЦІЯ)
# ========================================================
@auth_bp.route('/logout', methods=['POST'])
@jwt_required(verify_type=False)
def logout():
    jti = get_jwt()["jti"]
    db.session.add(TokenBlocklist(jti=jti))
    db.session.commit()
    return jsonify({"message": "Успішний вихід із системи"}), 200


# ========================================================
# BE-3: /me (ПРОФІЛЬ КОРИСТУВАЧА)
# ========================================================
@auth_bp.route('/me', methods=['GET', 'PUT'])
@jwt_required()
def me():
    user_id = get_jwt_identity()
    user = db.session.get(User, int(user_id))

    if not user:
        return jsonify({"error": "Користувача не знайдено"}), 404

    if request.method == 'GET':
        return jsonify(_serialize_user_profile(user)), 200

    data = request.get_json() or {}
    for field in ('first_name', 'last_name', 'phone'):
        if field in data:
            setattr(user, field, data[field])

    if user.role == UserRole.client:
        cp = user.client_profile or Client(user_id=user.id)
        if not user.client_profile:
            db.session.add(cp)
        for field in ('height_cm', 'weight_kg', 'emergency_contact', 'health_notes'):
            if field in data:
                setattr(cp, field, data[field] if data[field] != '' else None)
        if 'goal' in data:
            goal_val = data['goal']
            if not goal_val:
                cp.goal = None
            elif goal_val in [g.value for g in ClientGoal]:
                cp.goal = ClientGoal[goal_val]
            else:
                return jsonify({"error": "Некоректна фітнес-ціль"}), 400

    if user.role == UserRole.trainer and user.trainer_profile:
        tp = user.trainer_profile
        for field in ('specialization', 'experience_years', 'bio', 'hourly_rate', 'certificate_info'):
            if field in data:
                setattr(tp, field, data[field])

    db.session.commit()
    return jsonify(_serialize_user_profile(user)), 200


# ========================================================
# BE-3: ЗМІНА ПАРОЛЯ (PUT)
# ========================================================
@auth_bp.route('/change-password', methods=['PUT'])
@jwt_required()
def change_password():
    user_id = get_jwt_identity()
    user = db.session.get(User, int(user_id))

    data = request.get_json() or {}
    old_password = data.get('old_password')
    new_password = data.get('new_password')

    if not old_password or not new_password:
        return jsonify({"error": "Необхідно вказати старий та новий паролі"}), 400

    if not bcrypt.check_password_hash(user.password_hash, old_password):
        return jsonify({"error": "Поточний пароль вказано невірно"}), 400

    user.password_hash = bcrypt.generate_password_hash(new_password).decode('utf-8')
    db.session.commit()
    return jsonify({"message": "Пароль успішно змінено"}), 200

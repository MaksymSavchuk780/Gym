from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt, create_access_token, create_refresh_token
from app.models.users import db, User, Client, Trainer, UserRole, UserStatus, TokenBlocklist
from app import bcrypt

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

# ========================================================
# BE-2: РЕЄСТРАЦІЯ КОРИСТУВАЧІВ (З ВАЛІДАЦІЄЮ РОЛЕЙ)
# ========================================================
@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    email = data.get('email')
    password = data.get('password')
    requested_role_str = data.get('role', 'client')  # Отримуємо роль з фронту
    secret_key = data.get('secret_key')  # Ключ для адміна

    if not email or not password:
        return jsonify({"error": "Email та password обов'язкові"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Користувач з таким email вже існує"}), 409

    # 1. Визначаємо роль на основі даних з фронтенду
    if requested_role_str == 'admin':
        if secret_key == 'SUPER_SECRET_123':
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

        # 2. Створюємо базового користувача з правильною рольовою моделлю
        new_user = User(
            email=email,
            password_hash=password_hash,
            role=final_role,
            first_name=data.get('first_name', ''),
            last_name=data.get('last_name', ''),
            status=UserStatus.active
        )
        db.session.add(new_user)
        db.session.flush()  # Фіксуємо тимчасово в пам'яті, щоб отримати new_user.id

        # 3. Створюємо дочірні профілі відповідно до логіки системи (1:1)
        if final_role == UserRole.client:
            new_client = Client(user_id=new_user.id)
            db.session.add(new_client)
        elif final_role == UserRole.trainer:
            # Передаємо базові значення, щоб задовольнити суворі правила старої таблиці бази даних
            new_trainer = Trainer(
                user_id=new_user.id,
                specialization="Загальна спеціалізація",
                experience_years=0,
                hourly_rate=0.00
            )
            db.session.add(new_trainer)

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
            "role": user.role.value
        }
    }), 200

# ========================================================
# BE-3: REFRESH ТОКЕНА
# ========================================================
@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    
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
@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    
    if not user:
        return jsonify({"error": "Користувача не знайдено"}), 404

    res = {
        "id": user.id,
        "email": user.email,
        "role": user.role.value,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "phone": user.phone,
        "status": user.status.value
    }

    if user.role == UserRole.client and user.client_profile:
        res["client_profile"] = {
            "height_cm": user.client_profile.height_cm,
            "weight_kg": float(user.client_profile.weight_kg) if user.client_profile.weight_kg else None,
            "health_notes": user.client_profile.health_notes,
            "goal": user.client_profile.goal.value if user.client_profile.goal else None
        }
    elif user.role == UserRole.trainer and user.trainer_profile:
        res["trainer_profile"] = {
            "specialization": user.trainer_profile.specialization,
            "experience_years": user.trainer_profile.experience_years,
            "hourly_rate": float(user.trainer_profile.hourly_rate),
            "bio": user.trainer_profile.bio
        }

    return jsonify(res), 200

# ========================================================
# BE-3: ЗМІНА ПАРОЛЯ (PUT)
# ========================================================
@auth_bp.route('/change-password', methods=['PUT'])
@jwt_required()
def change_password():
    user_id = get_jwt_identity()
    user = User.query.get(int(user_id))
    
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
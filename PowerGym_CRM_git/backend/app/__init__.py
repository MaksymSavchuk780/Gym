import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from flask_bcrypt import Bcrypt
from config import Config
from app.models.users import db, TokenBlocklist  

migrate = Migrate()
jwt = JWTManager()
bcrypt = Bcrypt()

def create_app(test_config=None):
    """Фабрика створення додатку Flask за стандартами розробки"""
    flask_app = Flask(__name__)
    flask_app.config.from_object(Config)
    if test_config:
        flask_app.config.update(test_config)

    # Дозволяємо CORS для нашого React-фронтенду
    cors_origins = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]
    CORS(flask_app, resources={r"/api/*": {"origins": cors_origins}})

    # Ініціалізуємо компоненти
    db.init_app(flask_app)
    migrate.init_app(flask_app, db)
    jwt.init_app(flask_app)
    bcrypt.init_app(flask_app)

    # Перевірка відкликаних токенів при Logout (Вимога BE-3)
    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload):
        jti = jwt_payload["jti"]
        token = TokenBlocklist.query.filter_by(jti=jti).first()
        return token is not None

    with flask_app.app_context():
        from . import models

    # ==========================================
    # РЕЄСТРАЦІЯ МАРШРУТІВ ТА CLI-КОМАНД
    # ==========================================

    # ЕПІК 2: Автентифікація та користувачі
    from app.routes.auth import auth_bp
    from app.routes.users import users_bp
    flask_app.register_blueprint(auth_bp)
    flask_app.register_blueprint(users_bp)

    # ЕПІК 3: Тренери, вправи та програми тренувань
    from app.routes.trainers import trainers_bp
    from app.routes.exercises import exercises_bp
    from app.routes.programs import programs_bp
    flask_app.register_blueprint(trainers_bp)
    flask_app.register_blueprint(exercises_bp)
    flask_app.register_blueprint(programs_bp)

    # ЕПІК 4: Абонементи та оплати
    from app.routes.membership_management import membership_mgmt_bp
    from app.routes.payments import payments_bp
    flask_app.register_blueprint(membership_mgmt_bp)
    flask_app.register_blueprint(payments_bp)

    # ЕПІК 5: Рецепція, розклад та візити
    from app.routes.reception import reception_bp
    from app.routes.gym_schedule import gym_schedule_bp
    flask_app.register_blueprint(reception_bp)
    flask_app.register_blueprint(gym_schedule_bp)
    from app.routes.equipment import equipment_bp
    flask_app.register_blueprint(equipment_bp)

    # ЕПІК 7: Аналітика та звіти
    from app.routes.dashboard import dashboard_bp
    flask_app.register_blueprint(dashboard_bp)

    # Реєстрація CLI-команди для фонових задач (BE-15)
    from app.commands import update_membership_statuses
    flask_app.cli.add_command(update_membership_statuses)

    # Базовий перевірочний ендпоінт
    @flask_app.route('/api/health', methods=['GET'])
    def health_check():
        return jsonify({"status": "ok"}), 200

    return flask_app
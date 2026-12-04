import pytest
from dotenv import load_dotenv
# Завантажуємо .env, щоб фабрика не падала при ініціалізації конфігів
load_dotenv()

from app import create_app, db
from app.models.users import User, UserRole, UserStatus
from flask_jwt_extended import create_access_token

@pytest.fixture
def app():
    # Створюємо додаток із ізольованою SQLite в пам'яті до ініціалізації db
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
        "JWT_SECRET_KEY": "test-secret-key-for-unit-tests-32b",
    })

    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

def test_roles_decorator(app, client):
    with app.app_context():
        # Створюємо тестових користувачів
        client_user = User(email="client@test.com", password_hash="123", role=UserRole.client, status=UserStatus.active)
        admin_user = User(email="admin@test.com", password_hash="123", role=UserRole.admin, status=UserStatus.active)
        db.session.add_all([client_user, admin_user])
        db.session.commit()

        # Генеруємо токени з правильними ролями у claims
        client_token = create_access_token(identity=str(client_user.id), additional_claims={"role": "client"})
        admin_token = create_access_token(identity=str(admin_user.id), additional_claims={"role": "admin"})

    # Сценарій 1: Запит без токена (Очікуємо 401 Unauthorized)
    res_401 = client.get('/api/users')
    assert res_401.status_code == 401

    # Сценарій 2: Запит із чужою роллю (Клієнт намагається зайти в адмінку -> Очікуємо 403 Forbidden)
    res_403 = client.get('/api/users', headers={"Authorization": f"Bearer {client_token}"})
    assert res_403.status_code == 403

    # Сценарій 3: Запит із правильною роллю (Адмін заходить в адмінку -> Очікуємо 200 OK)
    res_200 = client.get('/api/users', headers={"Authorization": f"Bearer {admin_token}"})
    assert res_200.status_code == 200


def test_admin_registration_secret_key(client):
    res_bad = client.post(
        '/api/auth/register',
        json={"email": "newadmin@test.com", "password": "password123", "role": "admin", "secret_key": "SUPER_SECRET_123"},
    )
    assert res_bad.status_code == 403

    res_ok = client.post(
        '/api/auth/register',
        json={"email": "newadmin@test.com", "password": "password123", "role": "admin", "secret_key": '123!"№456;%:PoE'},
    )
    assert res_ok.status_code == 201
    assert res_ok.get_json()["role"] == "admin"
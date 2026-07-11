import sys
from dotenv import load_dotenv
load_dotenv()
from app import create_app
from app.models.users import db, User, UserRole, UserStatus, Client
from app.models.subscriptions import MembershipType, MembershipTypeEnum

def seed_data(reset=False):
    app = create_app()
    with app.app_context():
        if reset:
            print("Очищення бази даних за вимогою ТЗ...")
            db.drop_all()
            db.create_all()
            print("База очищена та перевизначена.")

        print("Генерація адміністратора та базових налаштувань...")

        # Перевіряємо, чи немає вже такого адміна
        if not User.query.filter_by(email="admin@powergym.com").first():
            from werkzeug.security import generate_password_hash
            
            # Створюємо головного адміна з ТЗ
            admin_user = User(
                email="admin@powergym.com",
                password_hash=generate_password_hash("admin123"), # Його пароль для входу
                role=UserRole.admin,
                first_name="Олексій",
                last_name="Адмін",
                status=UserStatus.active
            )
            db.session.add(admin_user)
            print("Адміністратора 'admin@powergym.com' з паролем 'admin123' створено!")

        # Додаємо базові типи абонементів
        if MembershipType.query.count() == 0:
            types = [
                MembershipType(name="Безліміт Місяць", type=MembershipTypeEnum.unlimited, duration_days=30, price=1500.00),
                MembershipType(name="8 занять", type=MembershipTypeEnum.limited_visits, duration_days=30, visit_limit=8, price=1000.00)
            ]
            db.session.add_all(types)
            print("Базові тарифи абонементів додано.")

        db.session.commit()
        print("Наповнення тестовими даними завершено успішно!")

if __name__ == "__main__":
    should_reset = "--reset" in sys.argv
    seed_data(reset=should_reset)
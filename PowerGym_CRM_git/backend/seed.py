import sys
from datetime import datetime, timedelta
from dotenv import load_dotenv

load_dotenv()

from app import create_app, bcrypt
from app.models.users import (
    db,
    User,
    UserRole,
    UserStatus,
    Client,
    Trainer,
    ClientGoal,
)
from app.models.subscriptions import (
    MembershipType,
    MembershipTypeEnum,
    Membership,
    MembershipStatus,
    Payment,
    PaymentMethod,
    PaymentStatus,
)
from app.models.equipment import (
    EquipmentCategory,
    Equipment,
    EquipmentStatus,
    EquipmentMaintenanceLog,
)
from app.models.programs import (
    Exercise,
    TrainingProgram,
    ProgramExercise,
    ClientProgram,
    DifficultyLevel,
    ProgramStatus,
)
from app.models.schedule import (
    GymZone,
    ClassType,
    Schedule,
    ScheduleStatus,
)


def _get_or_create_user(email, password, role, first_name, last_name, phone=None):
    user = User.query.filter_by(email=email).first()
    if user:
        return user
    user = User(
        email=email,
        password_hash=bcrypt.generate_password_hash(password).decode("utf-8"),
        role=role,
        first_name=first_name,
        last_name=last_name,
        phone=phone,
        status=UserStatus.active,
    )
    db.session.add(user)
    db.session.flush()
    return user


def seed_data(reset=False):
    app = create_app()
    with app.app_context():
        if reset:
            print("Очищення бази даних за вимогою ТЗ...")
            db.drop_all()
            db.create_all()
            print("База очищена та перевизначена.")

        print("Генерація користувачів та базових налашвань...")

        # 1. Адмін та менеджер
        _get_or_create_user("admin@powergym.com", "admin123", UserRole.admin, "Олексій", "Адмін", "+380501112233")
        _get_or_create_user("manager@powergym.com", "manager123", UserRole.manager, "Ірина", "Менеджер", "+380502223344")

        # 2. Тренери
        trainer_specs = [
            (
                "trainer1@powergym.com",
                "Артем",
                "Коваленко",
                "Кросфіт та функціональний тренінг",
                7,
                650.00,
                "Сертифікований тренер CrossFit Level 2, спеціаліст з силової витривалості.",
            ),
            (
                "trainer2@powergym.com",
                "Марія",
                "Савченко",
                "Йога, пілатес та реабілітація",
                5,
                550.00,
                "Інструктор з функціональної мобільності, пілатесу та здорової спини.",
            ),
            (
                "trainer3@powergym.com",
                "Дмитро",
                "Мельник",
                "Силовий тренінг та бокс",
                9,
                700.00,
                "Майстер спорту з боксу, підготовка до змагань та набір м'язової маси.",
            ),
        ]
        trainers = []
        for email, first, last, spec, exp, rate, bio in trainer_specs:
            u = _get_or_create_user(email, "trainer123", UserRole.trainer, first, last)
            tr = Trainer.query.filter_by(user_id=u.id).first()
            if not tr:
                tr = Trainer(
                    user_id=u.id,
                    specialization=spec,
                    experience_years=exp,
                    hourly_rate=rate,
                    bio=bio,
                )
                db.session.add(tr)
                db.session.flush()
            trainers.append(tr)

        # 3. Демо-клієнти
        u_client1 = _get_or_create_user("client@powergym.com", "client123", UserRole.client, "Максим", "Гончар", "+380671234567")
        client1 = Client.query.filter_by(user_id=u_client1.id).first()
        if not client1:
            client1 = Client(
                user_id=u_client1.id,
                height_cm=180,
                weight_kg=79.5,
                goal=ClientGoal.muscle_gain,
            )
            db.session.add(client1)
            db.session.flush()

        u_client2 = _get_or_create_user("olena@powergym.com", "client123", UserRole.client, "Олена", "Ткаченко", "+380679876543")
        if not Client.query.filter_by(user_id=u_client2.id).first():
            db.session.add(
                Client(
                    user_id=u_client2.id,
                    height_cm=168,
                    weight_kg=60.0,
                    goal=ClientGoal.general_fitness,
                )
            )

        # 4. Тарифи абонементів
        if MembershipType.query.count() == 0:
            types = [
                MembershipType(
                    name="Безліміт Місяць",
                    type=MembershipTypeEnum.unlimited,
                    duration_days=30,
                    price=1500.00,
                    description="Необмежений доступ до тренажерного залу, кардіо-зони та групових занять щодня з 07:00 до 22:00.",
                ),
                MembershipType(
                    name="8 занять",
                    type=MembershipTypeEnum.limited_visits,
                    duration_days=30,
                    visit_limit=8,
                    price=1000.00,
                    description="Оптимальний формат для тренувань двічі на тиждень у будь-який зручний час.",
                ),
                MembershipType(
                    name="Груповий Про",
                    type=MembershipTypeEnum.group_only,
                    duration_days=30,
                    visit_limit=12,
                    price=1200.00,
                    description="12 групових тренувань: кросфіт, бокс, йога та функціональні програми.",
                ),
                MembershipType(
                    name="Персональний Старт",
                    type=MembershipTypeEnum.personal_training,
                    duration_days=60,
                    visit_limit=10,
                    price=3500.00,
                    description="10 занять із персональним тренером, індивідуальна програма та супровід харчування.",
                ),
            ]
            db.session.add_all(types)
            db.session.flush()
            print("Базові тарифи абонементів додано.")

        # 5. Абонемент і оплата для демо-клієнта
        if Membership.query.count() == 0:
            unlimited = MembershipType.query.first()
            if unlimited and client1:
                today = datetime.utcnow().date()
                m = Membership(
                    client_id=client1.id,
                    membership_type_id=unlimited.id,
                    start_date=today,
                    end_date=today + timedelta(days=unlimited.duration_days),
                    visits_left=unlimited.visit_limit,
                    status=MembershipStatus.active,
                    price_paid=float(unlimited.price),
                )
                db.session.add(m)
                db.session.flush()
                db.session.add(
                    Payment(
                        client_id=client1.id,
                        membership_id=m.id,
                        amount=float(unlimited.price),
                        payment_method=PaymentMethod.card,
                        status=PaymentStatus.completed,
                        invoice_number=f"INV-{today.strftime('%Y%m%d')}-1001",
                        payment_date=datetime.utcnow(),
                    )
                )

        # 6. Зони залу та типи занять
        if GymZone.query.count() == 0:
            db.session.add_all([
                GymZone(name="Зал групових занять", capacity=20),
                GymZone(name="Зона CrossFit", capacity=15),
                GymZone(name="Силовий зал", capacity=25),
                GymZone(name="Студія йоги", capacity=16),
            ])
            db.session.flush()

        if ClassType.query.count() == 0:
            db.session.add_all([
                ClassType(name="Функціональний CrossFit", default_duration_minutes=60, max_participants=15, description="Високоінтенсивне кругове тренування."),
                ClassType(name="Силова Йога", default_duration_minutes=60, max_participants=16, description="Баланс, гнучкість і зміцнення м'язів кору."),
                ClassType(name="Бокс і Кардіо", default_duration_minutes=60, max_participants=12, description="Техніка ударів, робота на мішках та витривалість."),
                ClassType(name="Пілатес Мобільність", default_duration_minutes=50, max_participants=16, description="Відновлення постави та суглобова гімнастика."),
            ])
            db.session.flush()

        # 7. Тижневий розклад занять (починаючи від понеділка поточного тижня)
        if Schedule.query.count() == 0 and trainers:
            zones = GymZone.query.order_by(GymZone.id).all()
            ctypes = ClassType.query.order_by(ClassType.id).all()
            today = datetime.utcnow().date()
            monday = today - timedelta(days=today.weekday())
            weekly_slots = [
                (0, 9, 0, ctypes[1], trainers[1], zones[3]),
                (0, 18, 0, ctypes[0], trainers[0], zones[1]),
                (1, 10, 0, ctypes[3], trainers[1], zones[3]),
                (1, 19, 0, ctypes[2], trainers[2], zones[0]),
                (2, 18, 30, ctypes[0], trainers[0], zones[1]),
                (3, 9, 0, ctypes[1], trainers[1], zones[3]),
                (3, 19, 0, ctypes[2], trainers[2], zones[0]),
                (4, 17, 30, ctypes[0], trainers[0], zones[1]),
                (5, 11, 0, ctypes[3], trainers[1], zones[3]),
                (6, 12, 0, ctypes[1], trainers[1], zones[3]),
            ]
            for offset_days, hour, minute, ct, tr, zn in weekly_slots:
                start_dt = datetime.combine(monday + timedelta(days=offset_days), datetime.min.time()).replace(
                    hour=hour, minute=minute
                )
                end_dt = start_dt + timedelta(minutes=ct.default_duration_minutes)
                db.session.add(
                    Schedule(
                        class_type_id=ct.id,
                        trainer_id=tr.id,
                        room_id=zn.id,
                        is_personal=False,
                        start_time=start_dt,
                        end_time=end_dt,
                        capacity=ct.max_participants,
                        status=ScheduleStatus.scheduled,
                    )
                )

        # 8. Обладнання та категорії
        if EquipmentCategory.query.count() == 0:
            cat_cardio = EquipmentCategory(name="Кардіо")
            cat_strength = EquipmentCategory(name="Силові тренажери")
            cat_free = EquipmentCategory(name="Вільні ваги")
            db.session.add_all([cat_cardio, cat_strength, cat_free])
            db.session.flush()

            today = datetime.utcnow().date()
            eq1 = Equipment(
                category_id=cat_cardio.id,
                name="Бігова доріжка Technogym Run",
                serial_number="TG-RUN-001",
                status=EquipmentStatus.working,
                location_zone="Кардіо-зона",
                purchase_date=today - timedelta(days=365),
                last_maintenance_date=today - timedelta(days=60),
                next_maintenance_date=today + timedelta(days=120),
            )
            eq2 = Equipment(
                category_id=cat_cardio.id,
                name="Гребний тренажер Concept2",
                serial_number="C2-ROW-014",
                status=EquipmentStatus.working,
                location_zone="Зона CrossFit",
                purchase_date=today - timedelta(days=200),
                last_maintenance_date=today - timedelta(days=175),
                next_maintenance_date=today + timedelta(days=5),
            )
            eq3 = Equipment(
                category_id=cat_strength.id,
                name="Силова рама Rogue Monster",
                serial_number="RG-RACK-003",
                status=EquipmentStatus.working,
                location_zone="Силовий зал",
                purchase_date=today - timedelta(days=500),
                last_maintenance_date=today - timedelta(days=90),
                next_maintenance_date=today + timedelta(days=90),
            )
            db.session.add_all([eq1, eq2, eq3])
            db.session.flush()
            db.session.add(
                EquipmentMaintenanceLog(
                    equipment_id=eq1.id,
                    maintenance_date=today - timedelta(days=60),
                    description="Змащення полотна та перевірка датчиків пульсу",
                    cost=850.00,
                    performed_by="Сервіс GymTech",
                )
            )

        # 9. Бібліотека вправ та базова програма тренувань
        if Exercise.query.count() == 0:
            rack = Equipment.query.filter(Equipment.name.like("%рама%")).first()
            rower = Equipment.query.filter(Equipment.name.like("%Concept2%")).first()
            ex1 = Exercise(name="Присідання зі штангою", muscle_group="Ноги", equipment_id=rack.id if rack else None, difficulty=DifficultyLevel.intermediate, description="Базова вправа для розвитку сили ніг і кору.")
            ex2 = Exercise(name="Жим лежачи", muscle_group="Груди", equipment_id=rack.id if rack else None, difficulty=DifficultyLevel.intermediate, description="Класичний жим штанги на горизонтальній лаві.")
            ex3 = Exercise(name="Веслування на тренажері", muscle_group="Кардіо / Спина", equipment_id=rower.id if rower else None, difficulty=DifficultyLevel.beginner, description="Комплексна робота спини, ніг та серцево-судинної системи.")
            ex4 = Exercise(name="Планка на ліктях", muscle_group="Кор", difficulty=DifficultyLevel.beginner, description="Статичне утримання корпусу 45–60 секунд.")
            db.session.add_all([ex1, ex2, ex3, ex4])
            db.session.flush()

            if TrainingProgram.query.count() == 0 and trainers:
                prog = TrainingProgram(
                    name="Базовий силовий старт (Full Body)",
                    created_by=trainers[0].id,
                    goal=ClientGoal.muscle_gain,
                    difficulty_level=DifficultyLevel.beginner,
                    duration_weeks=4,
                    is_template=True,
                    description="Збалансована 2-денна програма для адаптації та росту силових показників.",
                )
                db.session.add(prog)
                db.session.flush()
                db.session.add_all([
                    ProgramExercise(program_id=prog.id, exercise_id=ex1.id, day_number=1, order_index=1, sets=4, reps=10, rest_seconds=90),
                    ProgramExercise(program_id=prog.id, exercise_id=ex2.id, day_number=1, order_index=2, sets=4, reps=10, rest_seconds=90),
                    ProgramExercise(program_id=prog.id, exercise_id=ex3.id, day_number=2, order_index=1, sets=3, reps=12, rest_seconds=60),
                    ProgramExercise(program_id=prog.id, exercise_id=ex4.id, day_number=2, order_index=2, sets=3, reps=60, rest_seconds=45, notes="секунд"),
                ])
                if client1:
                    today = datetime.utcnow().date()
                    db.session.add(
                        ClientProgram(
                            client_id=client1.id,
                            program_id=prog.id,
                            trainer_id=trainers[0].id,
                            start_date=today,
                            end_date=today + timedelta(days=28),
                            status=ProgramStatus.active,
                        )
                    )

        db.session.commit()
        print("Наповнення тестовими даними завершено успішно!")


if __name__ == "__main__":
    should_reset = "--reset" in sys.argv
    seed_data(reset=should_reset)

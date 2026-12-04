from datetime import datetime, timedelta
import pytest
from dotenv import load_dotenv
from flask_jwt_extended import create_access_token

load_dotenv()

from app import create_app, bcrypt
from app.models.users import db, User, Client, Trainer, UserRole, UserStatus
from app.models.subscriptions import MembershipType, MembershipTypeEnum
from app.models.equipment import EquipmentCategory, Equipment
from app.models.schedule import GymZone, ClassType


@pytest.fixture
def app():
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


def _auth_header(user):
    token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role.value, "user_id": user.id},
    )
    return {"Authorization": f"Bearer {token}"}


def _seed_actors():
    pw = bcrypt.generate_password_hash("password123").decode("utf-8")
    admin_u = User(email="adm@gym.com", password_hash=pw, role=UserRole.admin, first_name="Adm", last_name="One", status=UserStatus.active)
    trainer_u = User(email="trn@gym.com", password_hash=pw, role=UserRole.trainer, first_name="Trn", last_name="One", status=UserStatus.active)
    client_u = User(email="cln@gym.com", password_hash=pw, role=UserRole.client, first_name="Cln", last_name="One", status=UserStatus.active)
    db.session.add_all([admin_u, trainer_u, client_u])
    db.session.flush()

    tr = Trainer(user_id=trainer_u.id, specialization="CrossFit", experience_years=4, hourly_rate=500.0)
    cl = Client(user_id=client_u.id)
    db.session.add_all([tr, cl])
    db.session.commit()
    return admin_u, trainer_u, tr, client_u, cl


def test_membership_purchase_freeze_and_attendance(app, client):
    with app.app_context():
        admin_u, _, _, client_u, cl = _seed_actors()
        tariff = MembershipType(name="8 visits", type=MembershipTypeEnum.limited_visits, duration_days=30, visit_limit=8, price=1000.0)
        db.session.add(tariff)
        db.session.commit()
        admin_hdr = _auth_header(admin_u)
        client_hdr = _auth_header(client_u)
        client_id = cl.id
        tariff_id = tariff.id

    res_buy = client.post(
        "/api/memberships",
        json={"client_id": client_id, "membership_type_id": tariff_id, "payment_method": "card", "discount_percent": 10},
        headers=client_hdr,
    )
    assert res_buy.status_code == 201
    m_id = res_buy.get_json()["membership_id"]
    assert res_buy.get_json()["amount_paid"] == 1000.0

    # Check-in & check-out
    res_in = client.post("/api/attendance/check-in", json={"client_id": client_id}, headers=admin_hdr)
    assert res_in.status_code == 200
    att_id = res_in.get_json()["attendance_id"]

    res_dup = client.post("/api/attendance/check-in", json={"client_id": client_id}, headers=admin_hdr)
    assert res_dup.status_code == 400

    res_out = client.post("/api/attendance/check-out", json={"attendance_id": att_id}, headers=admin_hdr)
    assert res_out.status_code == 200

    # Freeze & unfreeze
    today = datetime.utcnow().date()
    res_freeze = client.post(
        f"/api/memberships/{m_id}/freeze",
        json={"freeze_start": today.isoformat(), "freeze_end": (today + timedelta(days=5)).isoformat(), "reason": "Trip"},
        headers=admin_hdr,
    )
    assert res_freeze.status_code == 200

    res_unfreeze = client.post(f"/api/memberships/{m_id}/unfreeze", headers=admin_hdr)
    assert res_unfreeze.status_code == 200

    res_pay = client.get("/api/payments", headers=admin_hdr)
    assert res_pay.status_code == 200
    assert res_pay.get_json()["total"] == 1


def test_schedule_conflict_booking_and_dashboard(app, client):
    with app.app_context():
        admin_u, trainer_u, tr, client_u, cl = _seed_actors()
        zone = GymZone(name="Main Hall", capacity=10)
        ct = ClassType(name="Yoga", default_duration_minutes=60, max_participants=10)
        tariff = MembershipType(name="Unlimited", type=MembershipTypeEnum.unlimited, duration_days=30, price=1500.0)
        db.session.add_all([zone, ct, tariff])
        db.session.commit()
        admin_hdr = _auth_header(admin_u)
        client_hdr = _auth_header(client_u)
        tr_id, z_id, ct_id, cl_id, t_id = tr.id, zone.id, ct.id, cl.id, tariff.id

    client.post("/api/memberships", json={"client_id": cl_id, "membership_type_id": t_id}, headers=admin_hdr)

    future_day = (datetime.utcnow().date() + timedelta(days=2)).isoformat()
    res_sched = client.post(
        "/api/schedule",
        json={"trainer_id": tr_id, "room_id": z_id, "class_type_id": ct_id, "date": future_day, "start_time": "10:00", "end_time": "11:00"},
        headers=admin_hdr,
    )
    assert res_sched.status_code == 201
    sched_id = res_sched.get_json()["id"]

    res_conflict = client.post(
        "/api/schedule",
        json={"trainer_id": tr_id, "room_id": z_id, "date": future_day, "start_time": "10:30", "end_time": "11:30"},
        headers=admin_hdr,
    )
    assert res_conflict.status_code == 409

    res_book = client.post("/api/bookings", json={"schedule_id": sched_id}, headers=client_hdr)
    assert res_book.status_code == 201

    res_dash = client.get("/api/dashboard/summary", headers=admin_hdr)
    assert res_dash.status_code == 200
    assert res_dash.get_json()["active_clients_count"] == 1


def test_equipment_broken_notification_and_maintenance(app, client):
    with app.app_context():
        admin_u, _, _, _, _ = _seed_actors()
        cat = EquipmentCategory(name="Cardio")
        db.session.add(cat)
        db.session.flush()
        eq = Equipment(category_id=cat.id, name="Treadmill")
        db.session.add(eq)
        db.session.commit()
        admin_hdr = _auth_header(admin_u)
        eq_id = eq.id

    res_broken = client.put(f"/api/equipment/{eq_id}", json={"status": "broken"}, headers=admin_hdr)
    assert res_broken.status_code == 200

    res_notif = client.get("/api/users/notifications", headers=admin_hdr)
    assert res_notif.status_code == 200
    assert len(res_notif.get_json()) == 1

    res_maint = client.post(
        f"/api/equipment/{eq_id}/maintenance",
        json={"description": "Replaced belt", "cost": 450},
        headers=admin_hdr,
    )
    assert res_maint.status_code == 201

    res_hist = client.get(f"/api/equipment/{eq_id}/maintenance", headers=admin_hdr)
    assert res_hist.status_code == 200
    assert res_hist.get_json()["total_expenses_all_time"] == 450.0


def test_programs_exercises_workout_logs_and_profile(app, client):
    with app.app_context():
        _, trainer_u, tr, client_u, cl = _seed_actors()
        trainer_hdr = _auth_header(trainer_u)
        client_hdr = _auth_header(client_u)
        tr_id, cl_id = tr.id, cl.id

    res_ex = client.post(
        "/api/exercises",
        json={"name": "Squat", "muscle_group": "Legs", "difficulty": "intermediate"},
        headers=trainer_hdr,
    )
    assert res_ex.status_code == 201
    ex_id = res_ex.get_json()["id"]

    res_prog = client.post(
        "/api/training-programs",
        json={
            "name": "Strength Base",
            "goal": "muscle_gain",
            "difficulty_level": "intermediate",
            "duration_weeks": 6,
            "exercises": [{"exercise_id": ex_id, "day_number": 1, "order_index": 1, "sets": 4, "reps": 8}],
        },
        headers=trainer_hdr,
    )
    assert res_prog.status_code == 201
    prog_id = res_prog.get_json()["id"]

    res_assign = client.post(
        "/api/client-programs",
        json={"client_id": cl_id, "program_id": prog_id, "trainer_id": tr_id},
        headers=trainer_hdr,
    )
    assert res_assign.status_code == 201
    cp_id = res_assign.get_json()["id"]

    res_log = client.post(
        "/api/workout-logs",
        json={"client_program_id": cp_id, "exercise_id": ex_id, "sets_done": 4, "reps_done": 8, "weight_used_kg": 80},
        headers=client_hdr,
    )
    assert res_log.status_code == 201

    res_logs = client.get(f"/api/workout-logs?client_program_id={cp_id}", headers=client_hdr)
    assert res_logs.status_code == 200
    assert res_logs.get_json()["progress_percent"] == 100.0

    res_me = client.put(
        "/api/auth/me",
        json={"first_name": "Updated", "goal": "endurance", "height_cm": 182},
        headers=client_hdr,
    )
    assert res_me.status_code == 200
    assert res_me.get_json()["first_name"] == "Updated"
    assert res_me.get_json()["client_profile"]["goal"] == "endurance"

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from sqlalchemy import func, extract
from app.models.users import db, Client, Trainer
from app.models.schedule import Schedule, Booking
import app.models.subscriptions as sub
import app.models.interactions as inter
import app.models.equipment as eq
from app.routes.users import roles_required
from datetime import datetime, timedelta

dashboard_bp = Blueprint('dashboard', __name__, url_prefix='/api/dashboard')

# ========================================================
# BE-27: ЗАГАЛЬНА ЗВЕДЕНА СТАТИСТИКА (SUMMARY)
# ========================================================
@dashboard_bp.route('/summary', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def get_dashboard_summary():
    today = datetime.utcnow().date()
    start_of_month = today.replace(day=1)

    # 1. Кількість активних клієнтів (через статус абонемента)
    m_class = getattr(sub, 'ClientMembership', getattr(sub, 'Membership', None))
    m_status = getattr(sub, 'MembershipStatus', None)
    
    active_clients = 0
    if m_class and m_status:
        active_clients = db.session.query(func.count(m_class.client_id.distinct()))\
            .filter(m_class.status == m_status.active).scalar() or 0

    # 2. Кількість тренерів
    total_trainers = db.session.query(func.count(Trainer.id)).scalar() or 0

    # 3. Дохід за поточний місяць
    pay_log = getattr(sub, 'PaymentLog', None)
    pay_status = getattr(sub, 'PaymentStatus', None)
    
    current_month_revenue = 0.0
    if pay_log and pay_status:
        current_month_revenue = db.session.query(func.sum(pay_log.amount))\
            .filter(pay_log.status == pay_status.paid)\
            .filter(pay_log.payment_date >= start_of_month).scalar() or 0.0

    # 4. Кількість занять сьогодні
    classes_today = db.session.query(func.count(Schedule.id))\
        .filter(Schedule.date == today).scalar() or 0

    # 5. Топ-3 найпопулярніші типи занять (за кількістю бронювань)
    # Оскільки типи можуть бути вшиті в розклад, групуємо по class_type
    top_classes = db.session.query(Schedule.class_type, func.count(Booking.id).label('bookings_count'))\
        .join(Booking, Booking.schedule_id == Schedule.id)\
        .group_by(Schedule.class_type)\
        .order_by(db.text('bookings_count DESC'))\
        .limit(3).all()

    top_three = [{"type": c[0].value if hasattr(c[0], 'value') else str(c[0]), "count": c[1]} for c in top_classes]

    return jsonify({
        "active_clients_count": active_clients,
        "total_trainers_count": total_trainers,
        "current_month_revenue": float(current_month_revenue),
        "classes_today_count": classes_today,
        "top_3_class_types": top_three
    }), 200


# ========================================================
# BE-28: ЗВІТ ПО ДОХОДАХ (ДЛЯ ЛІНІЙНОГО ГРАФІКА)
# ========================================================
@dashboard_bp.route('/revenue', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def get_revenue_report():
    pay_log = getattr(sub, 'PaymentLog', None)
    pay_status = getattr(sub, 'PaymentStatus', None)
    
    if not pay_log:
        return jsonify({"labels": [], "values": []}), 200

    # Для простоти та зручності фронтенду агрегуємо дохід за останні 30 днів по днях
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    
    revenue_data = db.session.query(
        func.date(pay_log.payment_date).label('pay_date'),
        func.sum(pay_log.amount)
    ).filter(pay_log.status == pay_status.paid)\
     .filter(pay_log.payment_date >= thirty_days_ago)\
     .group_by(func.date(pay_log.payment_date))\
     .order_by(func.date(pay_log.payment_date)).all()

    # Критерій приймання: Формат придатний для прямої побудови лінійного графіка: {labels: [...], values: [...]}
    labels = [str(row[0]) for row in revenue_data]
    values = [float(row[1]) for row in revenue_data]

    # Розбивка за методами оплати для дод. аналітики
    method_data = db.session.query(pay_log.payment_method, func.sum(pay_log.amount))\
        .filter(pay_log.status == pay_status.paid)\
        .group_by(pay_log.payment_method).all()
        
    breakdown_by_method = {m[0].value if hasattr(m[0], 'value') else str(m[0]): float(m[1]) for m in method_data}

    return jsonify({
        "labels": labels,
        "values": values,
        "breakdown_by_method": breakdown_by_method
    }), 200


# ========================================================
# BE-29: СТАТИСТИКА ВІДВІДУВАНОСТІ ТА ОБЛАДНАННЯ
# ========================================================
@dashboard_bp.route('/attendance-stats', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def get_attendance_stats():
    log_class = getattr(inter, 'AttendanceLog', getattr(inter, 'Attendance', None))
    
    # Готуємо погодинні кошики (з 7:00 до 22:00)
    hourly_distribution = {hour: 0 for hour in range(7, 23)}

    # 1. Рахуємо проходи через рецепцію (attendance)
    if log_class:
        attendance_rows = db.session.query(
            extract('hour', log_class.check_in_time).label('hour'),
            func.count(log_class.id)
        ).group_by(extract('hour', log_class.check_in_time)).all()
        
        for row in attendance_rows:
            h = int(row[0])
            if h in hourly_distribution:
                hourly_distribution[h] += row[1]

    # 2. Рахуємо записи на заняття (bookings) за часом початку занять
    booking_rows = db.session.query(
        extract('hour', Schedule.start_time).label('hour'),
        func.count(Booking.id)
    ).join(Booking, Booking.schedule_id == Schedule.id)\
     .group_by(extract('hour', Schedule.start_time)).all()

    for row in booking_rows:
        h = int(row[0])
        if h in hourly_distribution:
            hourly_distribution[h] += row[1]

    chart_data = [{"hour": f"{h}:00", "total_density": count} for h, count in hourly_distribution.items()]
    return jsonify(chart_data), 200


@dashboard_bp.route('/equipment-status', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def get_equipment_status_stats():
    equip_class = getattr(eq, 'Equipment', None)
    if not equip_class:
        return jsonify({"working": 0, "maintenance": 0, "broken": 0}), 200

    # Критерій приймання: Кількість обладнання за статусами
    status_stats = db.session.query(equip_class.status, func.count(equip_class.id))\
        .group_by(equip_class.status).all()

    output = {}
    for row in status_stats:
        status_name = row[0].value if hasattr(row[0], 'value') else str(row[0])
        output[status_name] = row[1]

    # Гарантуємо наявність усіх трьох ключів у відповіді
    return jsonify({
        "working": output.get("working", 0),
        "maintenance": output.get("maintenance", 0),
        "broken": output.get("broken", 0)
    }), 200
from datetime import datetime, timedelta
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from sqlalchemy import func, extract
from app.models.users import db, Trainer
from app.models.schedule import (
    Schedule,
    ScheduleStatus,
    Booking,
    BookingStatus,
    Attendance,
    ClassType,
)
from app.models.subscriptions import Membership, MembershipStatus, Payment, PaymentStatus
from app.models.equipment import Equipment
from app.routes.users import roles_required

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

    active_clients = (
        db.session.query(func.count(func.distinct(Membership.client_id)))
        .filter(Membership.status == MembershipStatus.active)
        .scalar()
        or 0
    )

    total_trainers = db.session.query(func.count(Trainer.id)).scalar() or 0

    current_month_revenue = (
        db.session.query(func.sum(Payment.amount))
        .filter(Payment.status == PaymentStatus.completed)
        .filter(Payment.payment_date >= start_of_month)
        .scalar()
        or 0.0
    )

    classes_today = (
        db.session.query(func.count(Schedule.id))
        .filter(func.date(Schedule.start_time) == today)
        .filter(Schedule.status != ScheduleStatus.cancelled)
        .scalar()
        or 0
    )

    top_classes = (
        db.session.query(
            func.coalesce(ClassType.name, 'Персональні тренування').label('class_name'),
            func.count(Booking.id).label('bookings_count'),
        )
        .select_from(Booking)
        .join(Schedule, Booking.schedule_id == Schedule.id)
        .outerjoin(ClassType, Schedule.class_type_id == ClassType.id)
        .filter(Booking.status != BookingStatus.cancelled)
        .group_by('class_name')
        .order_by(func.count(Booking.id).desc())
        .limit(3)
        .all()
    )

    top_three = [{"type": row[0], "count": row[1]} for row in top_classes]

    return jsonify({
        "active_clients_count": active_clients,
        "total_trainers_count": total_trainers,
        "current_month_revenue": float(current_month_revenue),
        "classes_today_count": classes_today,
        "top_3_class_types": top_three,
    }), 200


# ========================================================
# BE-28: ЗВІТ ПО ДОХОДАХ (ДЛЯ ЛІНІЙНОГО ГРАФІКА)
# ========================================================
@dashboard_bp.route('/revenue', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def get_revenue_report():
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)

    revenue_data = (
        db.session.query(
            func.date(Payment.payment_date).label('pay_date'),
            func.sum(Payment.amount),
        )
        .filter(Payment.status == PaymentStatus.completed)
        .filter(Payment.payment_date >= thirty_days_ago)
        .group_by(func.date(Payment.payment_date))
        .order_by(func.date(Payment.payment_date))
        .all()
    )

    labels = [str(row[0]) for row in revenue_data]
    values = [float(row[1]) for row in revenue_data]

    method_data = (
        db.session.query(Payment.payment_method, func.sum(Payment.amount))
        .filter(Payment.status == PaymentStatus.completed)
        .group_by(Payment.payment_method)
        .all()
    )
    breakdown_by_method = {
        m[0].value if hasattr(m[0], 'value') else str(m[0]): float(m[1])
        for m in method_data
    }

    return jsonify({
        "labels": labels,
        "values": values,
        "breakdown_by_method": breakdown_by_method,
    }), 200


# ========================================================
# BE-29: СТАТИСТИКА ВІДВІДУВАНОСТІ ТА ОБЛАДНАННЯ
# ========================================================
@dashboard_bp.route('/attendance-stats', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def get_attendance_stats():
    hourly_distribution = {hour: 0 for hour in range(7, 23)}

    attendance_rows = (
        db.session.query(
            extract('hour', Attendance.check_in_time).label('hour'),
            func.count(Attendance.id),
        )
        .group_by(extract('hour', Attendance.check_in_time))
        .all()
    )
    for row in attendance_rows:
        h = int(row[0])
        if h in hourly_distribution:
            hourly_distribution[h] += row[1]

    booking_rows = (
        db.session.query(
            extract('hour', Schedule.start_time).label('hour'),
            func.count(Booking.id),
        )
        .join(Booking, Booking.schedule_id == Schedule.id)
        .filter(Booking.status != BookingStatus.cancelled)
        .group_by(extract('hour', Schedule.start_time))
        .all()
    )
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
    status_stats = (
        db.session.query(Equipment.status, func.count(Equipment.id))
        .group_by(Equipment.status)
        .all()
    )

    output = {row[0].value: row[1] for row in status_stats}
    return jsonify({
        "working": output.get("working", 0),
        "maintenance": output.get("maintenance", 0),
        "broken": output.get("broken", 0),
        "decommissioned": output.get("decommissioned", 0),
    }), 200

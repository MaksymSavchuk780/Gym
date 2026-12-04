from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app.models.users import db, User, UserRole
from app.models.interactions import Notification
from app.models.equipment import (
    EquipmentCategory,
    Equipment,
    EquipmentStatus,
    EquipmentMaintenanceLog,
)
from app.routes.users import roles_required

equipment_bp = Blueprint('equipment', __name__, url_prefix='/api')


def _parse_date(date_str):
    if not date_str:
        return None
    return datetime.strptime(date_str, "%Y-%m-%d").date()


# ========================================================
# BE-18: CRUD КАТЕГОРІЙ ОБЛАДНАННЯ
# ========================================================
@equipment_bp.route('/equipment-categories', methods=['GET', 'POST'])
@jwt_required(optional=True)
def handle_categories():
    if request.method == 'GET':
        categories = EquipmentCategory.query.order_by(EquipmentCategory.id).all()
        return jsonify([{"id": c.id, "name": c.name} for c in categories]), 200

    claims = get_jwt()
    if not claims or claims.get("role") not in ['admin', 'manager']:
        return jsonify({"error": "Доступ заборонено"}), 403

    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    if not name:
        return jsonify({"error": "Назва категорії обов'язкова"}), 400

    new_cat = EquipmentCategory(name=name)
    db.session.add(new_cat)
    db.session.commit()
    return jsonify({"message": "Категорію створено", "id": new_cat.id}), 201


# ========================================================
# BE-18: CRUD ОБЛАДНАННЯ (СПИСОК ТА СТВОРЕННЯ)
# ========================================================
@equipment_bp.route('/equipment', methods=['GET', 'POST'])
@jwt_required(optional=True)
def handle_equipment():
    if request.method == 'GET':
        cat_id = request.args.get('category_id', type=int)
        status = request.args.get('status')
        zone = request.args.get('location_zone')

        query = Equipment.query
        if cat_id:
            query = query.filter(Equipment.category_id == cat_id)
        if status and status in [s.value for s in EquipmentStatus]:
            query = query.filter(Equipment.status == EquipmentStatus[status])
        if zone:
            query = query.filter(Equipment.location_zone == zone)

        items = query.order_by(Equipment.id).all()
        categories = {c.id: c.name for c in EquipmentCategory.query.all()}
        return jsonify([
            {
                "id": i.id,
                "name": i.name,
                "category_id": i.category_id,
                "category_name": categories.get(i.category_id, "-"),
                "serial_number": i.serial_number,
                "status": i.status.value,
                "location_zone": i.location_zone,
                "purchase_date": i.purchase_date.isoformat() if i.purchase_date else None,
                "purchase_price": float(i.purchase_price) if i.purchase_price is not None else None,
                "last_maintenance": i.last_maintenance_date.isoformat() if i.last_maintenance_date else None,
                "next_maintenance_date": i.next_maintenance_date.isoformat() if i.next_maintenance_date else None,
            }
            for i in items
        ]), 200

    claims = get_jwt()
    if not claims or claims.get("role") not in ['admin', 'manager']:
        return jsonify({"error": "Доступ заборонено"}), 403

    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    category_id = data.get('category_id')
    status_str = data.get('status', 'working')

    if not name or not category_id:
        return jsonify({"error": "Назва та category_id обов'язкові"}), 400
    if not db.session.get(EquipmentCategory, category_id):
        return jsonify({"error": "Категорію обладнання не знайдено"}), 404
    if status_str not in [s.value for s in EquipmentStatus]:
        return jsonify({"error": "Невірний статус обладнання"}), 400

    today = datetime.utcnow().date()
    next_maint = _parse_date(data.get('next_maintenance_date')) or (today + timedelta(days=180))

    new_eq = Equipment(
        name=name,
        category_id=category_id,
        serial_number=data.get('serial_number') or None,
        status=EquipmentStatus[status_str],
        location_zone=data.get('location_zone'),
        purchase_date=_parse_date(data.get('purchase_date')) or today,
        purchase_price=data.get('purchase_price') or None,
        next_maintenance_date=next_maint,
    )
    db.session.add(new_eq)
    db.session.commit()
    return jsonify({"message": "Обладнання додано", "id": new_eq.id}), 201


# ========================================================
# BE-18: РЕДАГУВАННЯ ТА МОНІТОРИНГ ПОЛОМОК
# ========================================================
@equipment_bp.route('/equipment/<int:eq_id>', methods=['PUT', 'DELETE'])
@jwt_required()
@roles_required('admin', 'manager')
def modify_equipment(eq_id):
    item = db.session.get(Equipment, eq_id)
    if not item:
        return jsonify({"error": "Обладнання не знайдено"}), 404

    if request.method == 'PUT':
        data = request.get_json() or {}
        old_status = item.status.value
        new_status = data.get('status', old_status)

        if new_status not in [s.value for s in EquipmentStatus]:
            return jsonify({"error": "Невірний статус обладнання"}), 400

        if 'name' in data:
            item.name = data['name']
        if 'category_id' in data:
            item.category_id = data['category_id']
        if 'location_zone' in data:
            item.location_zone = data['location_zone']
        if 'serial_number' in data:
            item.serial_number = data['serial_number'] or None
        if 'next_maintenance_date' in data:
            item.next_maintenance_date = _parse_date(data['next_maintenance_date'])
        item.status = EquipmentStatus[new_status]

        if new_status == 'broken' and old_status != 'broken':
            admin_and_managers = User.query.filter(
                User.role.in_([UserRole.admin, UserRole.manager])
            ).all()
            for user in admin_and_managers:
                db.session.add(
                    Notification(
                        user_id=user.id,
                        type="equipment_broken",
                        title="Поломка обладнання",
                        message=f"Тренажер '{item.name}' (ID: {item.id}) переведено у статус BROKEN. Потрібен ремонт.",
                        is_read=False,
                        created_at=datetime.utcnow(),
                    )
                )

        db.session.commit()
        return jsonify({"message": "Дані обладнання оновлено"}), 200

    db.session.delete(item)
    db.session.commit()
    return jsonify({"message": "Обладнання видалено з бази даних"}), 200


# ========================================================
# BE-19: ЖУРНАЛ ТЕХНІЧНОГО ОБСЛУГОВУВАННЯ (MAINTENANCE)
# ========================================================
@equipment_bp.route('/equipment/<int:eq_id>/maintenance', methods=['GET', 'POST'])
@jwt_required()
def handle_maintenance(eq_id):
    item = db.session.get(Equipment, eq_id)
    if not item:
        return jsonify({"error": "Обладнання не знайдено"}), 404

    if request.method == 'POST':
        claims = get_jwt()
        if claims.get("role") not in ['admin', 'manager']:
            return jsonify({"error": "Доступ заборонено"}), 403

        data = request.get_json() or {}
        cost = float(data.get('cost') or 0.0)
        maint_date = _parse_date(data.get('maintenance_date')) or datetime.utcnow().date()

        log = EquipmentMaintenanceLog(
            equipment_id=item.id,
            maintenance_date=maint_date,
            description=data.get('description') or 'Планове ТО виконано',
            cost=cost,
            performed_by=data.get('performed_by'),
        )
        db.session.add(log)

        item.last_maintenance_date = maint_date
        item.next_maintenance_date = _parse_date(data.get('next_maintenance_date')) or (maint_date + timedelta(days=180))
        item.status = EquipmentStatus.working

        db.session.commit()
        return jsonify({"message": "Технічне обслуговування зафіксовано, тренажер повернуто в роботу"}), 201

    logs = (
        EquipmentMaintenanceLog.query.filter_by(equipment_id=item.id)
        .order_by(EquipmentMaintenanceLog.maintenance_date.desc())
        .all()
    )
    total_spent = sum(float(l.cost) for l in logs if l.cost is not None)

    return jsonify({
        "equipment_id": item.id,
        "equipment_name": item.name,
        "total_expenses_all_time": round(total_spent, 2),
        "maintenance_history": [
            {
                "id": l.id,
                "date": l.maintenance_date.isoformat(),
                "description": l.description,
                "cost": float(l.cost) if l.cost is not None else 0.0,
                "performed_by": l.performed_by,
            }
            for l in logs
        ],
    }), 200


# ========================================================
# BE-20: ПЛАНУВАННЯ НАСТУПНОГО ТО (ДАШБОРД «ПОТРЕБУЄ УВАГИ»)
# ========================================================
@equipment_bp.route('/equipment/upcoming-maintenance', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def upcoming_maintenance():
    days_limit = request.args.get('days', 14, type=int)
    today = datetime.utcnow().date()
    target_date = today + timedelta(days=days_limit)

    items = Equipment.query.filter(
        Equipment.status != EquipmentStatus.decommissioned,
        Equipment.next_maintenance_date.isnot(None),
        Equipment.next_maintenance_date <= target_date,
    ).order_by(Equipment.next_maintenance_date.asc()).all()

    return jsonify([
        {
            "id": i.id,
            "name": i.name,
            "status": i.status.value,
            "location_zone": i.location_zone,
            "next_maintenance_date": i.next_maintenance_date.isoformat(),
        }
        for i in items
    ]), 200

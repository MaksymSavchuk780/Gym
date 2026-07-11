from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models.users import db, User, UserRole
from app.models.interactions import Notification
import app.models.programs as prog  # Для зв'язку з вправами
from app.routes.users import roles_required
from datetime import datetime, timedelta

# Динамічно імпортуємо моделі обладнання з твого пакета, щоб уникнути конфліктів назв
import app.models.equipment as eq 

equipment_bp = Blueprint('equipment', __name__, url_prefix='/api')

# ========================================================
# BE-18: CRUD КАТЕГОРІЙ ОБЛАДНАННЯ
# ========================================================
@equipment_bp.route('/equipment-categories', methods=['GET', 'POST'])
@jwt_required()
def handle_categories():
    category_class = getattr(eq, 'EquipmentCategory', None)
    if not category_class:
        return jsonify({"error": "Модель EquipmentCategory не знайдена"}), 500

    if request.method == 'GET':
        categories = category_class.query.all()
        return jsonify([{"id": c.id, "name": c.name} for c in categories]), 200

    if request.method == 'POST':
        data = request.get_json() or {}
        new_cat = category_class(name=data.get('name'))
        db.session.add(new_cat)
        db.session.commit()
        return jsonify({"message": "Категорію створено", "id": new_cat.id}), 201


# ========================================================
# BE-18: CRUD ОБЛАДНАННЯ (СПИСОК ТА СТВОРЕННЯ)
# ========================================================
@equipment_bp.route('/equipment', methods=['GET', 'POST'])
@jwt_required()
def handle_equipment():
    equip_class = getattr(eq, 'Equipment', None)
    if not equip_class:
        return jsonify({"error": "Модель Equipment не знайдена"}), 500

    if request.method == 'GET':
        cat_id = request.args.get('category_id')
        status = request.args.get('status')
        zone = request.args.get('location_zone')

        query = equip_class.query
        if cat_id:
            query = query.filter(equip_class.category_id == cat_id)
        if status:
            query = query.filter(equip_class.status == status)
        if zone:
            query = query.filter(equip_class.location_zone == zone)

        items = query.all()
        output = []
        for i in items:
            output.append({
                "id": i.id, "name": i.name, "status": i.status if isinstance(i.status, str) else i.status.value,
                "location_zone": i.location_zone, "last_maintenance": i.last_maintenance_date.isoformat() if i.last_maintenance_date else None
            })
        return jsonify(output), 200

    if request.method == 'POST':
        data = request.get_json() or {}
        new_eq = equip_class(
            name=data.get('name'), category_id=data.get('category_id'),
            status=data.get('status', 'working'), location_zone=data.get('location_zone'),
            purchase_date=datetime.utcnow().date()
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
    equip_class = getattr(eq, 'Equipment', None)
    item = equip_class.query.get_or_404(eq_id)

    if request.method == 'PUT':
        data = request.get_json() or {}
        old_status = item.status if isinstance(item.status, str) else item.status.value
        new_status = data.get('status', old_status)

        item.name = data.get('name', item.name)
        item.status = new_status

        # Критерій приймання: Зміна status на 'broken' автоматично створює notification для admin/manager
        if new_status == 'broken' and old_status != 'broken':
            admin_and_managers = User.query.filter(User.role.in_([UserRole.admin, UserRole.manager])).all()
            for user in admin_and_managers:
                # Шукаємо клієнтський id, якщо логіка прив'язана до client_id, або створюємо загальний лог
                notif = Notification(
                    client_id=None,  # Технічне сповіщення для персоналу
                    title="🚨 Поломка обладнання!",
                    message=f"Тренажер '{item.name}' (ID: {item.id}) переведено в статус BROKEN. Потрібен ремонт.",
                    is_read=False,
                    created_at=datetime.utcnow()
                )
                db.session.add(notif)

        db.session.commit()
        return jsonify({"message": "Дані обладнання оновлено"}), 200

    if request.method == 'DELETE':
        db.session.delete(item)
        db.session.commit()
        return jsonify({"message": "Обладнання видалено з бази даних"}), 200


# ========================================================
# BE-19: ЖУРНАЛ ТЕХНІЧНОГО ОБСЛУГОВУВАННЯ (MAINTENANCE)
# ========================================================
@equipment_bp.route('/equipment/<int:eq_id>/maintenance', methods=['GET', 'POST'])
@jwt_required()
def handle_maintenance(eq_id):
    equip_class = getattr(eq, 'Equipment', None)
    maint_class = getattr(eq, 'EquipmentMaintenance', getattr(eq, 'MaintenanceLog', None))
    
    item = equip_class.query.get_or_404(eq_id)

    if request.method == 'POST':
        data = request.get_json() or {}
        cost = float(data.get('cost', 0.0))

        # Створення запису в журнал ТО
        log = maint_class(
            equipment_id=item.id,
            maintenance_date=datetime.utcnow().date(),
            description=data.get('description', 'План ТО виконано'),
            cost=cost
        )
        db.session.add(log)

        # Критерій приймання: Автоматично оновлює last_maintenance_date і повертає статус у 'working'
        item.last_maintenance_date = datetime.utcnow().date()
        item.status = 'working'
        
        db.session.commit()
        return jsonify({"message": "Технічне обслуговування зафіксовано, тренажер повернуто в роботу"}), 201

    if request.method == 'GET':
        # Критерій приймання: Історія відсортована за датою, з підсумковою сумою витрат
        logs = maint_class.query.filter_by(equipment_id=item.id).order_by(maint_class.maintenance_date.desc()).all()
        total_spent = sum(float(l.cost) for l in logs if l.cost)

        output_logs = []
        for l in logs:
            output_logs.append({
                "id": l.id,
                "date": l.maintenance_date.isoformat(),
                "description": l.description,
                "cost": float(l.cost) if l.cost else 0.0
            })

        return jsonify({
            "equipment_id": item.id,
            "equipment_name": item.name,
            "total_expenses_all_time": round(total_spent, 2),
            "maintenance_history": output_logs
        }), 200


# ========================================================
# BE-20: ПЛАНУВАННЯ НАСТУПНОГО ТО (ДАШБОРД «ПОТРЕБУЄ УВАГИ»)
# ========================================================
@equipment_bp.route('/equipment/upcoming-maintenance', methods=['GET'])
@jwt_required()
@roles_required('admin', 'manager')
def upcoming_maintenance():
    equip_class = getattr(eq, 'Equipment', None)
    days_limit = request.args.get('days', 7, type=int)
    
    today = datetime.utcnow().date()
    target_date = today + timedelta(days=days_limit)

    # Шукаємо обладнання, у якого next_maintenance_date наступає найближчим часом
    # Якщо поля в базі немає, фільтруємо по логіці (last_maintenance + 180 днів) або за прямим полем, якщо воно описане
    if hasattr(equip_class, 'next_maintenance_date'):
        query = equip_class.query.filter(
            equip_class.next_maintenance_date >= today,
            equip_class.next_maintenance_date <= target_date
        )
    else:
        # Альтернативний фолбек, якщо поле в базі вираховується динамічно
        query = equip_class.query.filter(equip_class.last_maintenance_date <= today - timedelta(days=173))

    items = query.all()
    output = []
    for i in items:
        next_dt = getattr(i, 'next_maintenance_date', i.last_maintenance_date + timedelta(days=180) if i.last_maintenance_date else today)
        output.append({
            "id": i.id,
            "name": i.name,
            "status": i.status if isinstance(i.status, str) else i.status.value,
            "next_maintenance_date": next_dt.isoformat()
        })
    return jsonify(output), 200
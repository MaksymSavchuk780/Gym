from datetime import datetime, timedelta
import random
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models.users import db, UserRole, Client
import app.models.subscriptions as sub 
from app.routes.users import roles_required
from app.routes.users import roles_required

membership_mgmt_bp = Blueprint('membership_mgmt', __name__, url_prefix='/api')

# ========================================================
# BE-12: CRUD ТИПІВ АБОНЕМЕНТІВ
# ========================================================
@membership_mgmt_bp.route('/membership-types', methods=['GET', 'POST'])
@jwt_required(optional=True)
def handle_membership_types():
    if request.method == 'GET':
        claims = get_jwt()
        # Клієнти бачать лише активні, admin/manager — усі
        if claims and claims.get("role") in ['admin', 'manager']:
            types = MembershipType.query.all()
        else:
            types = MembershipType.query.filter_by(is_active=True).all()
            
        output = []
        for t in types:
            output.append({
                "id": t.id, "name": t.name, "type": t.type.value,
                "duration_days": t.duration_days, "price": float(t.price),
                "visit_limit": t.visit_limit, "is_active": t.is_active
            })
        return jsonify(output), 200

    # POST — Створення (Admin/Manager)
    current_user_role = get_jwt().get("role")
    if current_user_role not in ['admin', 'manager']:
        return jsonify({"error": "Доступ заборонено"}), 403
        
    data = request.get_json() or {}
    from app.models.subscriptions import MembershipTypeEnum
    new_type = MembershipType(
        name=data.get('name'),
        type=MembershipTypeEnum[data.get('type', 'unlimited')],
        duration_days=data.get('duration_days', 30),
        visit_limit=data.get('visit_limit'),
        price=data.get('price'),
        is_active=True
    )
    db.session.add(new_type)
    db.session.commit()
    return jsonify({"message": "Тип абонемента створено", "id": new_type.id}), 201


@membership_mgmt_bp.route('/membership-types/<int:type_id>', methods=['PUT', 'DELETE'])
@jwt_required()
@roles_required('admin', 'manager')
def modify_membership_type(type_id):
    t_type = MembershipType.query.get_or_404(type_id)
    
    if request.method == 'PUT':
        data = request.get_json() or {}
        t_type.name = data.get('name', t_type.name)
        if 'price' in data:
            t_type.price = data['price']
        if 'is_active' in data:
            t_type.is_active = data['is_active']
        db.session.commit()
        return jsonify({"message": "Тип абонемента оновлено"}), 200
        
    if request.method == 'DELETE':
        data = request.get_json() or {}
        force = data.get('force', False)
        
        # Критерій: неможливо деактивувати тариф, за яким є активні memberships, без force
        active_exists = ClientMembership.query.filter_by(membership_type_id=t_type.id, status=MembershipStatus.active).first()
        if active_exists and not force:
            return jsonify({"error": "За цим тарифом є активні абонементи. Передайте фанг {'force': true} для деактивації."}), 409
            
        t_type.is_active = False
        db.session.commit()
        return jsonify({"message": "Тип абонемента деактивовано (is_active=False)"}), 200


# ========================================================
# BE-13: ПОКУПКА АБОНЕМЕНТУ КЛІЄНТОМ
# ========================================================
@membership_mgmt_bp.route('/memberships', methods=['POST'])
@jwt_required()
def purchase_membership():
    data = request.get_json() or {}
    client_id = data.get('client_id')
    membership_type_id = data.get('membership_type_id')
    payment_method_str = data.get('payment_method', 'cash')
    discount_percent = float(data.get('discount_percent', 0))

    if not client_id or not membership_type_id:
        return jsonify({"error": "client_id та membership_type_id обов'язкові"}), 400

    client = Client.query.get_or_404(client_id)
    tariff = MembershipType.query.get_or_404(membership_type_id)

    # Рішення розробника щодо наявності активного абонемента:
    # Якщо вже є активний абонемент — ми повертаємо 409 Conflict, щоб запобігти випадковим дублікатам оплат.
    existing_active = ClientMembership.query.filter_by(client_id=client.id, status=MembershipStatus.active).first()
    if existing_active:
        return jsonify({"error": "У клієнта вже є активний абонемент. Спочатку скасуйте або дочекайтеся завершення поточного."}), 409

    try:
        start_date = datetime.utcnow().date()
        end_date = start_date + timedelta(days=tariff.duration_days)

        new_membership = ClientMembership(
            client_id=client.id, membership_type_id=tariff.id,
            start_date=start_date, end_date=end_date,
            visits_left=tariff.visit_limit, status=MembershipStatus.active
        )
        db.session.add(new_membership)
        db.session.flush()

        # Розрахунок вартості з урахуванням знижки
        base_price = float(tariff.price)
        final_price = base_price * (1 - (discount_percent / 100))

        # Генерація унікального інвойсу: INV-YYYYMMDD-XXXX
        date_str = datetime.utcnow().strftime("%Y%m%dd")
        rand_suffix = f"{random.randint(1000, 9999)}"
        invoice_num = f"INV-{date_str}-{rand_suffix}"

        new_payment = PaymentLog(
            client_id=client.id, client_membership_id=new_membership.id,
            amount=final_price, payment_method=PaymentMethod[payment_method_str],
            status=PaymentStatus.paid, invoice_number=invoice_num,
            payment_date=datetime.utcnow()
        )
        db.session.add(new_payment)
        db.session.commit()

        return jsonify({
            "message": "Абонемент куплено", "membership_id": new_membership.id,
            "invoice_number": invoice_num, "amount_paid": final_price
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500


# ========================================================
# BE-14: ЗАМОРОЗКА / РОЗМОРОЗКА / СКАСУВАННЯ
# ========================================================
@membership_mgmt_bp.route('/memberships/<int:membership_id>/freeze', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager')
def freeze_membership(membership_id):
    m = ClientMembership.query.get_or_404(membership_id)
    
    if m.status != MembershipStatus.active:
        return jsonify({"error": "Не можна заморозити вже заморожений або скасований абонемент"}), 409
        
    data = request.get_json() or {}
    start_str = data.get('freeze_start')
    end_str = data.get('freeze_end')
    
    start_dt = datetime.strptime(start_str, "%Y-%m-%d").date()
    end_dt = datetime.strptime(end_str, "%Y-%m-%d").date()
    days = (end_dt - start_dt).days

    # Ліміт: максимум 14 днів заморозки
    if days > 14 or days <= 0:
        return jsonify({"error": "Термін заморозки повинен бути від 1 до 14 днів за ТЗ"}), 400

    m.status = MembershipStatus.frozen
    m.end_date = m.end_date + timedelta(days=days)

    freeze_log = MembershipFreeze(
        client_membership_id=m.id, freeze_start=start_dt,
        freeze_end=end_dt, reason=data.get('reason', '')
    )
    db.session.add(freeze_log)
    db.session.commit()
    return jsonify({"message": f"Абонемент заморожено на {days} днів"}), 200


@membership_mgmt_bp.route('/memberships/<int:membership_id>/unfreeze', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager')
def unfreeze_membership(membership_id):
    m = ClientMembership.query.get_or_404(membership_id)
    if m.status != MembershipStatus.frozen:
        return jsonify({"error": "Абонемент не перебуває в статусі заморозки"}), 400
        
    m.status = MembershipStatus.active
    db.session.commit()
    return jsonify({"message": "Абонемент успішно розморожено"}), 200


@membership_mgmt_bp.route('/memberships/<int:membership_id>/cancel', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager')
def cancel_membership(membership_id):
    m = ClientMembership.query.get_or_404(membership_id)
    m.status = MembershipStatus.archived # Скасований
    db.session.commit()
    return jsonify({"message": "Абонемент успішно скасовано"}), 200


# ========================================================
# BE-17: КАБІНЕТ КЛІЄНТА (ВЛАСНІ ДАНІ)
# ========================================================
@membership_mgmt_bp.route('/clients/<int:client_id>/memberships', methods=['GET'])
@jwt_required()
def get_client_own_memberships(client_id):
    claims = get_jwt()
    current_uid = int(get_jwt_identity())
    client = Client.query.get_or_404(client_id)

    # Критерій: Клієнт бачить лише свої дані (403 якщо до чужого id), персонал — будь-чиї
    if claims.get("role") not in ['admin', 'manager'] and client.user_id != current_uid:
        return jsonify({"error": "Доступ заборонено (Чужий кабінет)"}), 403

    m_list = ClientMembership.query.filter_by(client_id=client.id).all()
    output = [{"id": mx.id, "start_date": mx.start_date.isoformat(), "end_date": mx.end_date.isoformat(), "status": mx.status.value} for mx in m_list]
    return jsonify(output), 200


@membership_mgmt_bp.route('/clients/<int:client_id>/payments', methods=['GET'])
@jwt_required()
def get_client_own_payments(client_id):
    claims = get_jwt()
    current_uid = int(get_jwt_identity())
    client = Client.query.get_or_404(client_id)

    if claims.get("role") not in ['admin', 'manager'] and client.user_id != current_uid:
        return jsonify({"error": "Доступ заборонено (Чужий кабінет)"}), 403

    p_list = PaymentLog.query.filter_by(client_id=client.id).all()
    output = [{"id": px.id, "amount": float(px.amount), "method": px.payment_method.value, "invoice": px.invoice_number} for px in p_list]
    return jsonify(output), 200
from datetime import datetime, timedelta
import random
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models.users import db, Client
from app.models.subscriptions import (
    MembershipType,
    MembershipTypeEnum,
    Membership,
    MembershipStatus,
    MembershipFreeze,
    Payment,
    PaymentMethod,
    PaymentStatus,
)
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
        if claims and claims.get("role") in ['admin', 'manager']:
            types = MembershipType.query.all()
        else:
            types = MembershipType.query.filter_by(is_active=True).all()

        return jsonify([
            {
                "id": t.id,
                "name": t.name,
                "type": t.type.value,
                "duration_days": t.duration_days,
                "price": float(t.price),
                "visit_limit": t.visit_limit,
                "description": t.description,
                "is_active": t.is_active,
            }
            for t in types
        ]), 200

    claims = get_jwt()
    if not claims or claims.get("role") not in ['admin', 'manager']:
        return jsonify({"error": "Доступ заборонено"}), 403

    data = request.get_json() or {}
    name = data.get('name')
    price = data.get('price')
    type_str = data.get('type', 'unlimited')
    if not name or price is None:
        return jsonify({"error": "Назва та ціна тарифу обов'язкові"}), 400
    if type_str not in [t.value for t in MembershipTypeEnum]:
        return jsonify({"error": "Невірний тип абонемента"}), 400

    new_type = MembershipType(
        name=name,
        type=MembershipTypeEnum[type_str],
        duration_days=int(data.get('duration_days', 30)),
        visit_limit=data.get('visit_limit') or None,
        price=float(price),
        description=data.get('description'),
        is_active=bool(data.get('is_active', True)),
    )
    db.session.add(new_type)
    db.session.commit()
    return jsonify({"message": "Тип абонемента створено", "id": new_type.id}), 201


@membership_mgmt_bp.route('/membership-types/<int:type_id>', methods=['PUT', 'DELETE'])
@jwt_required()
@roles_required('admin', 'manager')
def modify_membership_type(type_id):
    t_type = db.session.get(MembershipType, type_id)
    if not t_type:
        return jsonify({"error": "Тариф не знайдено"}), 404

    if request.method == 'PUT':
        data = request.get_json() or {}
        if 'name' in data:
            t_type.name = data['name']
        if 'type' in data and data['type'] in [t.value for t in MembershipTypeEnum]:
            t_type.type = MembershipTypeEnum[data['type']]
        if 'duration_days' in data:
            t_type.duration_days = int(data['duration_days'])
        if 'visit_limit' in data:
            t_type.visit_limit = data['visit_limit'] or None
        if 'price' in data:
            t_type.price = float(data['price'])
        if 'description' in data:
            t_type.description = data['description']
        if 'is_active' in data:
            t_type.is_active = bool(data['is_active'])
        db.session.commit()
        return jsonify({"message": "Тип абонемента оновлено"}), 200

    data = request.get_json(silent=True) or {}
    force = bool(data.get('force', False))

    active_exists = Membership.query.filter_by(
        membership_type_id=t_type.id,
        status=MembershipStatus.active,
    ).first()
    if active_exists and not force:
        return jsonify({
            "error": "За цим тарифом є активні абонементи. Передайте {'force': true} для деактивації."
        }), 409

    t_type.is_active = False
    db.session.commit()
    return jsonify({"message": "Тип абонемента деактивовано (is_active=False)"}), 200


# ========================================================
# BE-13: СПИСОК І ПОКУПКА АБОНЕМЕНТІВ
# ========================================================
@membership_mgmt_bp.route('/memberships', methods=['GET', 'POST'])
@jwt_required()
def handle_memberships():
    claims = get_jwt()
    role = claims.get("role")
    current_uid = int(get_jwt_identity())

    if request.method == 'GET':
        if role not in ['admin', 'manager']:
            return jsonify({"error": "Доступ заборонено"}), 403

        status_filter = request.args.get('status')
        query = Membership.query.order_by(Membership.id.desc())
        if status_filter and status_filter in [s.value for s in MembershipStatus]:
            query = query.filter(Membership.status == MembershipStatus[status_filter])

        items = []
        for m in query.all():
            cl = db.session.get(Client, m.client_id)
            tariff = db.session.get(MembershipType, m.membership_type_id)
            items.append({
                "id": m.id,
                "client_id": m.client_id,
                "client_name": f"{cl.user.first_name or ''} {cl.user.last_name or ''}".strip() or cl.user.email if cl else "-",
                "client_email": cl.user.email if cl else "-",
                "membership_type_id": m.membership_type_id,
                "membership_type_name": tariff.name if tariff else "-",
                "start_date": m.start_date.isoformat(),
                "end_date": m.end_date.isoformat(),
                "visits_left": m.visits_left,
                "status": m.status.value,
                "price_paid": float(m.price_paid),
                "purchased_at": m.purchased_at.isoformat(),
            })
        return jsonify(items), 200

    data = request.get_json() or {}
    membership_type_id = data.get('membership_type_id')
    payment_method_str = data.get('payment_method', 'card' if role == 'client' else 'cash')
    discount_percent = float(data.get('discount_percent', 0))

    if role in ['admin', 'manager']:
        client_id = data.get('client_id')
        client = db.session.get(Client, client_id) if client_id else None
    else:
        client = Client.query.filter_by(user_id=current_uid).first()
        discount_percent = 0.0

    if not client or not membership_type_id:
        return jsonify({"error": "client_id та membership_type_id обов'язкові"}), 400

    if payment_method_str not in [pm.value for pm in PaymentMethod]:
        return jsonify({"error": "Невірний метод оплати"}), 400

    if not (0 <= discount_percent <= 100):
        return jsonify({"error": "Знижка має бути від 0 до 100%"}), 400

    tariff = db.session.get(MembershipType, membership_type_id)
    if not tariff:
        return jsonify({"error": "Тариф не знайдено"}), 404

    existing_active = Membership.query.filter(
        Membership.client_id == client.id,
        Membership.status.in_([MembershipStatus.active, MembershipStatus.frozen]),
    ).first()
    if existing_active:
        return jsonify({
            "error": "У клієнта вже є активний або заморожений абонемент."
        }), 409

    try:
        start_date = datetime.utcnow().date()
        end_date = start_date + timedelta(days=tariff.duration_days)
        final_price = round(float(tariff.price) * (1 - (discount_percent / 100)), 2)

        new_membership = Membership(
            client_id=client.id,
            membership_type_id=tariff.id,
            start_date=start_date,
            end_date=end_date,
            visits_left=tariff.visit_limit,
            status=MembershipStatus.active,
            price_paid=final_price,
        )
        db.session.add(new_membership)
        db.session.flush()

        date_str = datetime.utcnow().strftime("%Y%m%d")
        invoice_num = f"INV-{date_str}-{random.randint(1000, 9999)}"

        new_payment = Payment(
            client_id=client.id,
            membership_id=new_membership.id,
            amount=final_price,
            payment_method=PaymentMethod[payment_method_str],
            status=PaymentStatus.completed,
            invoice_number=invoice_num,
            payment_date=datetime.utcnow(),
        )
        db.session.add(new_payment)
        db.session.commit()

        return jsonify({
            "message": "Абонемент куплено",
            "membership_id": new_membership.id,
            "invoice_number": invoice_num,
            "amount_paid": final_price,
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
    m = db.session.get(Membership, membership_id)
    if not m:
        return jsonify({"error": "Абонемент не знайдено"}), 404

    if m.status != MembershipStatus.active:
        return jsonify({"error": "Не можна заморозити неактивний абонемент"}), 409

    data = request.get_json() or {}
    start_str = data.get('freeze_start')
    end_str = data.get('freeze_end')
    if not start_str or not end_str:
        return jsonify({"error": "Вкажіть freeze_start та freeze_end"}), 400

    start_dt = datetime.strptime(start_str, "%Y-%m-%d").date()
    end_dt = datetime.strptime(end_str, "%Y-%m-%d").date()
    days = (end_dt - start_dt).days

    if days > 14 or days <= 0:
        return jsonify({"error": "Термін заморозки повинен бути від 1 до 14 днів"}), 400

    m.status = MembershipStatus.frozen
    m.end_date = m.end_date + timedelta(days=days)

    freeze_log = MembershipFreeze(
        membership_id=m.id,
        freeze_start=start_dt,
        freeze_end=end_dt,
        reason=data.get('reason', ''),
    )
    db.session.add(freeze_log)
    db.session.commit()
    return jsonify({"message": f"Абонемент заморожено на {days} днів"}), 200


@membership_mgmt_bp.route('/memberships/<int:membership_id>/unfreeze', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager')
def unfreeze_membership(membership_id):
    m = db.session.get(Membership, membership_id)
    if not m:
        return jsonify({"error": "Абонемент не знайдено"}), 404
    if m.status != MembershipStatus.frozen:
        return jsonify({"error": "Абонемент не перебуває в статусі заморозки"}), 400

    m.status = MembershipStatus.active
    db.session.commit()
    return jsonify({"message": "Абонемент успішно розморожено"}), 200


@membership_mgmt_bp.route('/memberships/<int:membership_id>/cancel', methods=['POST'])
@jwt_required()
@roles_required('admin', 'manager')
def cancel_membership(membership_id):
    m = db.session.get(Membership, membership_id)
    if not m:
        return jsonify({"error": "Абонемент не знайдено"}), 404
    m.status = MembershipStatus.cancelled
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
    client = db.session.get(Client, client_id)
    if not client:
        return jsonify({"error": "Клієнта не знайдено"}), 404

    if claims.get("role") not in ['admin', 'manager'] and client.user_id != current_uid:
        return jsonify({"error": "Доступ заборонено (Чужий кабінет)"}), 403

    m_list = Membership.query.filter_by(client_id=client.id).order_by(Membership.id.desc()).all()
    output = []
    for mx in m_list:
        tariff = db.session.get(MembershipType, mx.membership_type_id)
        output.append({
            "id": mx.id,
            "membership_type_id": mx.membership_type_id,
            "membership_type_name": tariff.name if tariff else "Абонемент",
            "start_date": mx.start_date.isoformat(),
            "end_date": mx.end_date.isoformat(),
            "visits_left": mx.visits_left,
            "price_paid": float(mx.price_paid),
            "status": mx.status.value,
            "purchased_at": mx.purchased_at.isoformat(),
        })
    return jsonify(output), 200


@membership_mgmt_bp.route('/clients/<int:client_id>/payments', methods=['GET'])
@jwt_required()
def get_client_own_payments(client_id):
    claims = get_jwt()
    current_uid = int(get_jwt_identity())
    client = db.session.get(Client, client_id)
    if not client:
        return jsonify({"error": "Клієнта не знайдено"}), 404

    if claims.get("role") not in ['admin', 'manager'] and client.user_id != current_uid:
        return jsonify({"error": "Доступ заборонено (Чужий кабінет)"}), 403

    p_list = Payment.query.filter_by(client_id=client.id).order_by(Payment.payment_date.desc()).all()
    return jsonify([
        {
            "id": px.id,
            "amount": float(px.amount),
            "method": px.payment_method.value,
            "status": px.status.value,
            "invoice": px.invoice_number,
            "date": px.payment_date.isoformat(),
        }
        for px in p_list
    ]), 200

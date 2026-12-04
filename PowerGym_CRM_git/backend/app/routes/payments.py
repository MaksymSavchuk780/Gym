from datetime import datetime
import random
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models.users import db, Client
from app.models.subscriptions import Payment, PaymentMethod, PaymentStatus
from app.routes.users import roles_required

payments_bp = Blueprint('payments', __name__, url_prefix='/api/payments')


@payments_bp.route('', methods=['GET', 'POST'])
@jwt_required()
@roles_required('admin', 'manager')
def handle_payments():
    if request.method == 'GET':
        client_id = request.args.get('client_id')
        method = request.args.get('payment_method')
        status = request.args.get('status')
        sort_by = request.args.get('sort_by', 'date')
        sort_order = request.args.get('sort_order', 'desc')
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)

        query = Payment.query
        if client_id:
            query = query.filter(Payment.client_id == client_id)
        if method and method in [m.value for m in PaymentMethod]:
            query = query.filter(Payment.payment_method == PaymentMethod[method])
        if status and status in [s.value for s in PaymentStatus]:
            query = query.filter(Payment.status == PaymentStatus[status])

        sort_col = Payment.amount if sort_by == 'amount' else Payment.payment_date
        query = query.order_by(sort_col.asc() if sort_order == 'asc' else sort_col.desc())

        pagination = query.paginate(page=page, per_page=per_page, error_out=False)
        items = []
        for p in pagination.items:
            cl = db.session.get(Client, p.client_id)
            items.append({
                "id": p.id,
                "client_id": p.client_id,
                "client_name": f"{cl.user.first_name or ''} {cl.user.last_name or ''}".strip() or cl.user.email if cl else "-",
                "amount": float(p.amount),
                "method": p.payment_method.value,
                "status": p.status.value,
                "invoice": p.invoice_number,
                "date": p.payment_date.isoformat(),
            })
        return jsonify({
            "items": items,
            "total": pagination.total,
            "page": pagination.page,
            "pages": pagination.pages,
            "total_pages": pagination.pages or 1,
        }), 200

    data = request.get_json() or {}
    client_id = data.get('client_id')
    amount = data.get('amount')
    method_str = data.get('payment_method', 'cash')

    if not client_id or amount is None or float(amount) <= 0:
        return jsonify({"error": "Вкажіть коректні client_id та суму оплати"}), 400
    if method_str not in [m.value for m in PaymentMethod]:
        return jsonify({"error": "Невірний метод оплати"}), 400
    if not db.session.get(Client, client_id):
        return jsonify({"error": "Клієнта не знайдено"}), 404

    date_str = datetime.utcnow().strftime("%Y%m%d")
    invoice_num = f"INV-{date_str}-MISC-{random.randint(100, 999)}"

    new_pay = Payment(
        client_id=client_id,
        amount=float(amount),
        payment_method=PaymentMethod[method_str],
        status=PaymentStatus.completed,
        invoice_number=invoice_num,
        payment_date=datetime.utcnow(),
    )
    db.session.add(new_pay)
    db.session.commit()
    return jsonify({"message": "Разову оплату зафіксовано", "invoice_number": invoice_num}), 201

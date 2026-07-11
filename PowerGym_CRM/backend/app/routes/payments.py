from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models.users import db
import app.models.subscriptions as sub  # Імпортуємо модуль повністю
from app.routes.users import roles_required
from datetime import datetime

payments_bp = Blueprint('payments', __name__, url_prefix='/api/payments')

@payments_bp.route('', methods=['GET', 'POST'])
@jwt_required()
@roles_required('admin', 'manager')
def handle_payments():
    if request.method == 'GET':
        client_id = request.args.get('client_id')
        method = request.args.get('payment_method')
        status = request.args.get('status')
        sort_by = request.args.get('sort_by', 'date')  # date або amount
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)

        query = sub.PaymentLog.query  # Використовуємо через префікс sub
        if client_id:
            query = query.filter(sub.PaymentLog.client_id == client_id)
        if method:
            query = query.filter(sub.PaymentLog.payment_method == method)
        if status:
            query = query.filter(sub.PaymentLog.status == status)

        # Сортування за датою або сумою
        if sort_by == 'amount':
            query = query.order_by(sub.PaymentLog.amount.desc())
        else:
            query = query.order_by(sub.PaymentLog.payment_date.desc())

        pagination = query.paginate(page=page, per_page=per_page, error_out=False)
        items = []
        for p in pagination.items:
            items.append({
                "id": p.id, 
                "client_id": p.client_id, 
                "amount": float(p.amount),
                "method": p.payment_method.value, 
                "status": p.status.value,
                "invoice": p.invoice_number, 
                "date": p.payment_date.isoformat()
            })
        return jsonify({"items": items, "total": pagination.total, "page": pagination.page}), 200

    if request.method == 'POST':
        data = request.get_json() or {}
        import random
        date_str = datetime.utcnow().strftime("%Y%m%dd")
        invoice_num = f"INV-{date_str}-MISC-{random.randint(100, 999)}"
        
        new_pay = sub.PaymentLog(  # Створення об'єкта через префікс sub
            client_id=data.get('client_id'),
            amount=data.get('amount'),
            payment_method=sub.PaymentMethod[data.get('payment_method', 'cash')],
            status=sub.PaymentStatus.paid,
            invoice_number=invoice_num,
            payment_date=datetime.utcnow()
        )
        db.session.add(new_pay)
        db.session.commit()
        return jsonify({"message": "Разову оплату зафіксовано", "invoice_number": invoice_num}), 201
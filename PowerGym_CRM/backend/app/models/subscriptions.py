import enum
from datetime import datetime
# Імпортуємо db з нашого першого файлу, щоб SQLAlchemy розуміла, що це одна база даних
from app.models.users import db

# ========================================================
# Переліки (ENUM), які вимагає ТЗ для абонементів та оплат
# ========================================================

class MembershipTypeEnum(enum.Enum):
    unlimited = 'unlimited'
    limited_visits = 'limited_visits'
    group_only = 'group_only'
    personal_training = 'personal_training'

class MembershipStatus(enum.Enum):
    active = 'active'
    frozen = 'frozen'
    expired = 'expired'
    cancelled = 'cancelled'

class PaymentMethod(enum.Enum):
    cash = 'cash'
    card = 'card'
    online = 'online'

class PaymentStatus(enum.Enum):
    pending = 'pending'
    completed = 'completed'
    refunded = 'refunded'
    failed = 'failed'


# ========================================================
# ТАБЛИЦЯ 4: membership_types — тарифи абонементів
# ========================================================
class MembershipType(db.Model):
    __tablename__ = 'membership_types'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)
    type = db.Column(db.Enum(MembershipTypeEnum), nullable=False)
    duration_days = db.Column(db.Integer, nullable=False)
    visit_limit = db.Column(db.Integer, nullable=True)  # NULL означає безліміт
    price = db.Column(db.Numeric(10, 2), nullable=False)  # DECIMAL(10,2) для точної ціни
    description = db.Column(db.Text, nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)


# ========================================================
# ТАБЛИЦЯ 5: memberships — придбані абонементи клієнтів
# ========================================================
class Membership(db.Model):
    __tablename__ = 'memberships'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    # Зв'язок з таблицею клієнтів. Забороняємо видаляти клієнта, якщо у нього є абонемент (RESTRICT)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id', ondelete='RESTRICT'), nullable=False)
    membership_type_id = db.Column(db.Integer, db.ForeignKey('membership_types.id', ondelete='RESTRICT'), nullable=False)
    
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    visits_left = db.Column(db.Integer, nullable=True)
    status = db.Column(db.Enum(MembershipStatus), default=MembershipStatus.active, nullable=False)  # За замовчуванням active
    price_paid = db.Column(db.Numeric(10, 2), nullable=False)
    purchased_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


# ========================================================
# ТАБЛИЦЯ 6: membership_freezes — історія заморозок
# ========================================================
class MembershipFreeze(db.Model):
    __tablename__ = 'membership_freezes'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    # Якщо видаляється абонемент, його історія заморозок теж видаляється (RESTRICT убезпечує від видалення активних даних)
    membership_id = db.Column(db.Integer, db.ForeignKey('memberships.id', ondelete='RESTRICT'), nullable=False)
    
    freeze_start = db.Column(db.Date, nullable=False)
    freeze_end = db.Column(db.Date, nullable=False)
    reason = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


# ========================================================
# ТАБЛИЦЯ 7: payments — фінансові платежі
# ========================================================
class Payment(db.Model):
    __tablename__ = 'payments'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id', ondelete='RESTRICT'), nullable=False)
    # Зв'язок nullable=True, бо ТЗ каже: "NULL, якщо оплата не пов'язана з абонементом (напр. разове заняття)"
    membership_id = db.Column(db.Integer, db.ForeignKey('memberships.id', ondelete='RESTRICT'), nullable=True)
    
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    payment_method = db.Column(db.Enum(PaymentMethod), nullable=False)
    status = db.Column(db.Enum(PaymentStatus), default=PaymentStatus.completed, nullable=False)
    invoice_number = db.Column(db.String(40), unique=True, nullable=False)  # Унікальний номер квитанції
    payment_date = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
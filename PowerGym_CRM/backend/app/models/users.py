from datetime import datetime
import enum
# Імпортуємо SQLAlchemy
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

# 1. Створюємо переліки (ENUM), які вимагає ТЗ
class UserRole(enum.Enum):
    admin = 'admin'
    manager = 'manager'
    trainer = 'trainer'
    client = 'client'

class UserStatus(enum.Enum):
    active = 'active'
    blocked = 'blocked'
    archived = 'archived'

class Gender(enum.Enum):
    male = 'male'
    female = 'female'
    other = 'other'

class ClientGoal(enum.Enum):
    weight_loss = 'weight_loss'
    muscle_gain = 'muscle_gain'
    endurance = 'endurance'
    general_fitness = 'general_fitness'
    rehab = 'rehab'

# ========================================================
# ТАБЛИЦЯ 1: users — усі облікові записи системи
# ========================================================
class User(db.Model):
    __tablename__ = 'users'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'} # Вимога ТЗ

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True) # Унікальний, з індексом
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.Enum(UserRole), nullable=False, index=True) # З індексом для швидкого пошуку по ролях
    first_name = db.Column(db.String(60), nullable=True)
    last_name = db.Column(db.String(60), nullable=True)
    phone = db.Column(db.String(20), nullable=True)
    birth_date = db.Column(db.Date, nullable=True)
    gender = db.Column(db.Enum(Gender), nullable=True)
    avatar_url = db.Column(db.String(255), nullable=True)
    status = db.Column(db.Enum(UserStatus), default=UserStatus.active, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Зв'язки 1:1 до розширень таблиць (якщо користувач є тренером або клієнтом)
    trainer_profile = db.relationship('Trainer', uselist=False, backref='user', cascade="all, delete-orphan")
    client_profile = db.relationship('Client', uselist=False, backref='user', cascade="all, delete-orphan")

    # НАДІЙНИЙ КОНСТРУКТОР ДЛЯ СИНХРОНІЗАЦІЇ З ФРОНТЕНДОМ
    def __init__(self, email, role, status='active', **kwargs):
        super(User, self).__init__(**kwargs)
        self.email = email
        
        # Конвертуємо рядок з фронтенду (напр. 'trainer') у валідний ENUM для SQLAlchemy
        if isinstance(role, str):
            try:
                self.role = UserRole[role]
            except KeyError:
                self.role = UserRole.client
        else:
            self.role = role

        if isinstance(status, str):
            try:
                self.status = UserStatus[status]
            except KeyError:
                self.status = UserStatus.active
        else:
            self.status = status

    def set_password(self, password):
        # Метод для сумісності з роутами реєстрації
        from werkzeug.security import generate_password_hash
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        # Метод для логіну
        from werkzeug.security import check_password_hash
        return check_password_hash(self.password_hash, password)


# ========================================================
# ТАБЛИЦЯ 2: trainers — профіль тренера (1:1 до users)
# ========================================================
class Trainer(db.Model):
    __tablename__ = 'trainers'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    # Зв'язок UNIQUE FK на users.id з правилом ON DELETE RESTRICT (заборона каскадного видалення користувача)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='RESTRICT'), unique=True, nullable=False)
    
    specialization = db.Column(db.String(150), nullable=True) # Поставили nullable=True, щоб при реєстрації не викидало помилку порожнього поля
    experience_years = db.Column(db.SmallInteger, nullable=True) # Менеджер або адмін заповнять це пізніше в кабінеті
    bio = db.Column(db.Text, nullable=True)
    hourly_rate = db.Column(db.Numeric(10, 2), nullable=True) # DECIMAL(10,2) для грошей
    certificate_info = db.Column(db.Text, nullable=True)

    def __init__(self, user_id, specialization=None, experience_years=None, hourly_rate=None, **kwargs):
        super(Trainer, self).__init__(**kwargs)
        self.user_id = user_id
        self.specialization = specialization or "Загальна спеціалізація"
        self.experience_years = experience_years or 0
        self.hourly_rate = hourly_rate or 0.00


# ========================================================
# ТАБЛИЦЯ 3: clients — профіль клієнта (1:1 до users)
# ========================================================
class Client(db.Model):
    __tablename__ = 'clients'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    # Зв'язок UNIQUE FK на users.id з правилом ON DELETE RESTRICT
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='RESTRICT'), unique=True, nullable=False)
    
    height_cm = db.Column(db.SmallInteger, nullable=True)
    weight_kg = db.Column(db.Numeric(5, 2), nullable=True) # DECIMAL(5,2)
    emergency_contact = db.Column(db.String(100), nullable=True)
    health_notes = db.Column(db.Text, nullable=True)
    goal = db.Column(db.Enum(ClientGoal), nullable=True)

    def __init__(self, user_id, **kwargs):
        super(Client, self).__init__(**kwargs)
        self.user_id = user_id


# ========================================================
# ТАБЛИЦЯ 4: token_blocklist — для відкликання токенів при Logout (BE-3)
# ========================================================
class TokenBlocklist(db.Model):
    __tablename__ = 'token_blocklist'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    jti = db.Column(db.String(36), nullable=False, index=True)  # Унікальний ID JWT токена
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
from datetime import datetime
import enum
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

# 1. Створюємо переліки (ENUM)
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
# ТАБЛИЦЯ 1: users
# ========================================================
class User(db.Model):
    __tablename__ = 'users'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.Enum(UserRole), nullable=False, index=True)
    first_name = db.Column(db.String(60), nullable=True)
    last_name = db.Column(db.String(60), nullable=True)
    phone = db.Column(db.String(20), nullable=True)
    birth_date = db.Column(db.Date, nullable=True)
    gender = db.Column(db.Enum(Gender), nullable=True)
    avatar_url = db.Column(db.String(255), nullable=True)
    status = db.Column(db.Enum(UserStatus), default=UserStatus.active, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    trainer_profile = db.relationship('Trainer', uselist=False, backref='user', cascade="all, delete-orphan")
    client_profile = db.relationship('Client', uselist=False, backref='user', cascade="all, delete-orphan")

# ========================================================
# ТАБЛИЦЯ 2: trainers
# ========================================================
class Trainer(db.Model):
    __tablename__ = 'trainers'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='RESTRICT'), unique=True, nullable=False)
    specialization = db.Column(db.String(150), nullable=True)
    experience_years = db.Column(db.SmallInteger, nullable=True)
    bio = db.Column(db.Text, nullable=True)
    hourly_rate = db.Column(db.Numeric(10, 2), nullable=True)
    certificate_info = db.Column(db.Text, nullable=True)

# ========================================================
# ТАБЛИЦЯ 3: clients
# ========================================================
class Client(db.Model):
    __tablename__ = 'clients'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='RESTRICT'), unique=True, nullable=False)
    height_cm = db.Column(db.SmallInteger, nullable=True)
    weight_kg = db.Column(db.Numeric(5, 2), nullable=True)
    emergency_contact = db.Column(db.String(100), nullable=True)
    health_notes = db.Column(db.Text, nullable=True)
    goal = db.Column(db.Enum(ClientGoal), nullable=True)

# ========================================================
# ТАБЛИЦЯ 4: token_blocklist
# ========================================================
class TokenBlocklist(db.Model):
    __tablename__ = 'token_blocklist'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    jti = db.Column(db.String(36), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
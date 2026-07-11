import enum
from datetime import datetime
# Імпортуємо db, щоб SQLAlchemy розуміла, що всі таблиці зв'язані в одну базу
from app.models.users import db

# ========================================================
# Переліки (ENUM) для обладнання за вимогами ТЗ
# ========================================================

class EquipmentStatus(enum.Enum):
    working = 'working'
    maintenance = 'maintenance'
    broken = 'broken'
    decommissioned = 'decommissioned'


# ========================================================
# ТАБЛИЦЯ 8: equipment_categories — категорії (кардіо, силові...)
# ========================================================
class EquipmentCategory(db.Model):
    __tablename__ = 'equipment_categories'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(80), nullable=False)


# ========================================================
# ТАБЛИЦЯ 9: equipment — самі тренажери та інвентар
# ========================================================
class Equipment(db.Model):
    __tablename__ = 'equipment'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    # Зв'язок з категорією. Якщо категорія видаляється, замовник вимагає RESTRICT
    category_id = db.Column(db.Integer, db.ForeignKey('equipment_categories.id', ondelete='RESTRICT'), nullable=False)
    
    name = db.Column(db.String(120), nullable=False)
    serial_number = db.Column(db.String(80), unique=True, nullable=True) # Може бути NULL, але якщо є — унікальний
    status = db.Column(db.Enum(EquipmentStatus), default=EquipmentStatus.working, nullable=False)
    location_zone = db.Column(db.String(60), nullable=True)
    purchase_date = db.Column(db.Date, nullable=True)
    purchase_price = db.Column(db.Numeric(10, 2), nullable=True)
    last_maintenance_date = db.Column(db.Date, nullable=True)
    next_maintenance_date = db.Column(db.Date, nullable=True)


# ========================================================
# ТАБЛИЦЯ 10: equipment_maintenance_log — журнал ремонту/ТО
# ========================================================
class EquipmentMaintenanceLog(db.Model):
    __tablename__ = 'equipment_maintenance_log'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    # Важливо: обов'язковий зв'язок з тренажером. Без нього запис не створиться
    equipment_id = db.Column(db.Integer, db.ForeignKey('equipment.id', ondelete='RESTRICT'), nullable=False)
    
    maintenance_date = db.Column(db.Date, nullable=False)
    description = db.Column(db.Text, nullable=False)
    cost = db.Column(db.Numeric(10, 2), nullable=True)
    performed_by = db.Column(db.String(120), nullable=True)
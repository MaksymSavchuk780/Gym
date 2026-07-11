import enum
from datetime import datetime
# Імпортуємо db, щоб SQLAlchemy розуміла, що всі таблиці зв'язані в одну базу
from app.models.users import db

# ========================================================
# Переліки (ENUM) для розкладу за вимогами ТЗ
# ========================================================

class ScheduleStatus(enum.Enum):
    scheduled = 'scheduled'
    cancelled = 'cancelled'
    completed = 'completed'

class BookingStatus(enum.Enum):
    booked = 'booked'
    attended = 'attended'
    no_show = 'no_show'
    cancelled = 'cancelled'


# ========================================================
# ТАБЛИЦЯ 16: gym_zones — зали/зони для занять
# ========================================================
class GymZone(db.Model):
    __tablename__ = 'gym_zones'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(80), nullable=False)  # «Зал групових занять», «Зона кросфіту»
    capacity = db.Column(db.SmallInteger, nullable=False)  # Максимальна кількість людей


# ========================================================
# ТАБЛИЦЯ 17: class_types — типи групових занять
# ========================================================
class ClassType(db.Model):
    __tablename__ = 'class_types'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)  # Йога, Zumba, Кросфіт, Бокс
    default_duration_minutes = db.Column(db.SmallInteger, nullable=False)
    max_participants = db.Column(db.SmallInteger, nullable=False)  # Ліміт за замовчуванням
    description = db.Column(db.Text, nullable=True)


# ========================================================
# ТАБЛИЦЯ 18: schedule — розклад занять (групові + персональні)
# ========================================================
class Schedule(db.Model):
    __tablename__ = 'schedule'
    # Додаємо індекс на start_time для швидких вибірок у календарі
    __table_args__ = (
        db.Index('idx_schedule_start_time', 'start_time'),
        {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    
    # Вимога ТЗ: class_type_id має бути nullable (NULL для персональних тренувань)
    class_type_id = db.Column(db.Integer, db.ForeignKey('class_types.id', ondelete='RESTRICT'), nullable=True)
    trainer_id = db.Column(db.Integer, db.ForeignKey('trainers.id', ondelete='RESTRICT'), nullable=False)
    room_id = db.Column(db.Integer, db.ForeignKey('gym_zones.id', ondelete='RESTRICT'), nullable=False)
    
    is_personal = db.Column(db.Boolean, default=False, nullable=False)
    start_time = db.Column(db.DateTime, nullable=False)
    end_time = db.Column(db.DateTime, nullable=False)
    capacity = db.Column(db.SmallInteger, nullable=False)  # Може відрізнятись від class_types
    status = db.Column(db.Enum(ScheduleStatus), default=ScheduleStatus.scheduled, nullable=False)


# ========================================================
# ТАБЛИЦЯ 19: bookings — запис клієнтів на заняття
# ========================================================
class Booking(db.Model):
    __tablename__ = 'bookings'
    # Вимога ТЗ: Створюємо UNIQUE індекс на пару (schedule_id, client_id)
    __table_args__ = (
        db.UniqueConstraint('schedule_id', 'client_id', name='uq_schedule_client'),
        {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    schedule_id = db.Column(db.Integer, db.ForeignKey('schedule.id', ondelete='RESTRICT'), nullable=False)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id', ondelete='RESTRICT'), nullable=False)
    status = db.Column(db.Enum(BookingStatus), default=BookingStatus.booked, nullable=False)
    booked_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


# ========================================================
# ТАБЛИЦЯ 20: attendance — журнал відвідувань залу (вхід/вихід)
# ========================================================
class Attendance(db.Model):
    __tablename__ = 'attendance'
    # Додаємо індекс на check_in_time для аналітики та швидких вибірок
    __table_args__ = (
        db.Index('idx_attendance_check_in', 'check_in_time'),
        {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id', ondelete='RESTRICT'), nullable=False)
    membership_id = db.Column(db.Integer, db.ForeignKey('memberships.id', ondelete='RESTRICT'), nullable=False)
    check_in_time = db.Column(db.DateTime, nullable=False)
    check_out_time = db.Column(db.DateTime, nullable=True)  # NULL означає, що клієнт ще в залі
from datetime import datetime
# Імпортуємо наш головний об'єкт бази db
from app.models.users import db

# ========================================================
# ТАБЛИЦЯ 21: notifications — сповіщення користувачів
# ========================================================
class Notification(db.Model):
    __tablename__ = 'notifications'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    # Зв'язок CASCADE: якщо акаунт користувача видаляється, його сповіщення чистяться автоматично (вимога ТЗ)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    
    type = db.Column(db.String(50), nullable=False)  # Напр: membership_expiring, payment_received
    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False, nullable=False)  # За замовчуванням не прочитано
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


# ========================================================
# ТАБЛИЦЯ 22: reviews — відгуки клієнтів
# ========================================================
class Review(db.Model):
    __tablename__ = 'reviews'
    __table_args__ = (
        db.CheckConstraint('rating >= 1 AND rating <= 5', name='check_rating_range'),
        {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id', ondelete='RESTRICT'), nullable=False)
    trainer_id = db.Column(db.Integer, db.ForeignKey('trainers.id', ondelete='RESTRICT'), nullable=True)
    schedule_id = db.Column(db.Integer, db.ForeignKey('schedule.id', ondelete='RESTRICT'), nullable=True)
    
    # Виправили TinyInteger -> SmallInteger
    rating = db.Column(db.SmallInteger, nullable=False)  # Число від 1 до 5
    comment = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
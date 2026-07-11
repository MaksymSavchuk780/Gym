import click
from datetime import datetime, timedelta
from flask.cli import with_appcontext
from app.models.users import db
import app.models.subscriptions as sub  # Імпортуємо модуль повністю
from app.models.interactions import Notification

@click.command('update-membership-statuses')
@with_appcontext
def update_membership_statuses():
    """Фонова задача оновлення абонементів та нотифікацій (BE-15)"""
    today = datetime.utcnow().date()
    click.echo(f"Запуск обробки статусів за {today.isoformat()}...")

    # Шукаємо активні абонементи через динамічний пошук класу в модулі
    # Перевіряємо обидва можливі варіанти назви класу в твоїх моделях
    membership_class = getattr(sub, 'ClientMembership', getattr(sub, 'Membership', None))
    status_enum = getattr(sub, 'MembershipStatus', None)

    if not membership_class or not status_enum:
        click.echo("Помилка: Не вдалося знайти класи абонементів у моделях subscriptions.py")
        return

    # 1. Переводимо прострочені абонементи в 'expired'
    expired_memberships = membership_class.query.filter(
        membership_class.end_date < today,
        membership_class.status == status_enum.active
    ).all()

    for m in expired_memberships:
        m.status = status_enum.expired
    
    click.echo(f"Оновлено {len(expired_memberships)} абонементів у статус 'expired'.")

    # 2. Попередження за 3 дні до закінчення
    target_date = today + timedelta(days=3)
    ending_soon = membership_class.query.filter(
        membership_class.end_date == target_date,
        membership_class.status == status_enum.active
    ).all()

    notif_count = 0
    for m in ending_soon:
        # Перевірка на ідемпотентність
        existing_notif = Notification.query.filter_by(
            client_id=m.client_id,
            title="Завершення дії абонемента"
        ).filter(db.func.date(Notification.created_at) == today).first()

        if not existing_notif:
            notif = Notification(
                client_id=m.client_id,
                title="Завершення дії абонемента",
                message=f"Ваш абонемент закінчується через 3 дні ({m.end_date.isoformat()}). Подовжте його вчасно!",
                is_read=False
            )
            db.session.add(notif)
            notif_count += 1

    db.session.commit()
    click.echo(f"Створено {notif_count} нових ідемпотентних сповіщень.")
    click.echo("Обробку завершено успішно.")
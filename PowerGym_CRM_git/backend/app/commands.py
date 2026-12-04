import click
from datetime import datetime, timedelta
from flask.cli import with_appcontext
from app.models.users import db, Client
from app.models.subscriptions import Membership, MembershipStatus
from app.models.interactions import Notification


@click.command('update-membership-statuses')
@with_appcontext
def update_membership_statuses():
    """Фонова задача оновлення абонементів та нотифікацій (BE-15)"""
    today = datetime.utcnow().date()
    click.echo(f"Запуск обробки статусів за {today.isoformat()}...")

    expired_memberships = Membership.query.filter(
        Membership.end_date < today,
        Membership.status == MembershipStatus.active,
    ).all()

    for m in expired_memberships:
        m.status = MembershipStatus.expired

    click.echo(f"Оновлено {len(expired_memberships)} абонементів у статус 'expired'.")

    target_date = today + timedelta(days=3)
    ending_soon = Membership.query.filter(
        Membership.end_date == target_date,
        Membership.status == MembershipStatus.active,
    ).all()

    notif_count = 0
    for m in ending_soon:
        client = db.session.get(Client, m.client_id)
        if not client:
            continue

        existing_notif = Notification.query.filter(
            Notification.user_id == client.user_id,
            Notification.type == "membership_expiring",
            db.func.date(Notification.created_at) == today,
        ).first()

        if not existing_notif:
            db.session.add(
                Notification(
                    user_id=client.user_id,
                    type="membership_expiring",
                    title="Завершення дії абонемента",
                    message=f"Ваш абонемент закінчується через 3 дні ({m.end_date.isoformat()}). Подовжте його вчасно!",
                    is_read=False,
                )
            )
            notif_count += 1

    db.session.commit()
    click.echo(f"Створено {notif_count} нових ідемпотентних сповіщень.")
    click.echo("Обробку завершено успішно.")

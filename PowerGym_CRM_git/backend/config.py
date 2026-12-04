import os
from datetime import timedelta
from urllib.parse import quote_plus

# Клас конфігурації застосунку
class Config:
    # Зчитуємо дані з .env, а якщо їх там немає — ставимо стандартні значення
    DB_USER = os.getenv("DB_USER", "root")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_PORT = os.getenv("DB_PORT", "3306")
    DB_NAME = os.getenv("DB_NAME", "powergym_db")

    # Формуємо рядок підключення до MySQL за вимогою ТЗ (через mysql+pymysql)
    SQLALCHEMY_DATABASE_URI = (
        f"mysql+pymysql://{quote_plus(DB_USER)}:{quote_plus(DB_PASSWORD)}"
        f"@{DB_HOST}:{DB_PORT}/{DB_NAME}?charset=utf8mb4"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Налаштування для JWT-авторизації
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "fallback-secret-key")
    # ТЗ вимагає: access-токен живе 15 хвилин
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=15)
    # ТЗ вимагає: refresh-токен живе 30 днів
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=30)
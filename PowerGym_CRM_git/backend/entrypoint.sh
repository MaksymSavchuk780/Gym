#!/bin/sh
set -e

echo "Waiting for MySQL at ${DB_HOST:-db}:${DB_PORT:-3306}..."
python - <<'EOF'
import os
import time
import pymysql

host = os.getenv("DB_HOST", "db")
port = int(os.getenv("DB_PORT", "3306"))
user = os.getenv("DB_USER", "root")
password = os.getenv("DB_PASSWORD", "")
database = os.getenv("DB_NAME", "powergym_db")

for attempt in range(1, 31):
    try:
        conn = pymysql.connect(
            host=host,
            port=port,
            user=user,
            password=password,
            database=database,
            connect_timeout=3,
        )
        conn.close()
        print("MySQL is ready!")
        break
    except Exception as exc:
        print(f"Attempt {attempt}/30: MySQL not ready yet ({exc})")
        time.sleep(2)
else:
    raise SystemExit("Timed out waiting for MySQL")
EOF

echo "Applying database migrations..."
flask db upgrade

if [ "${RUN_SEED:-true}" = "true" ]; then
    echo "Seeding initial data..."
    python seed.py
fi

exec "$@"

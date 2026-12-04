# PowerGym CRM

A full-stack fitness club management system (CRM) and public club website built with **Flask**, **MySQL 8**, **React 19**, **Tailwind CSS**, and **Docker Compose**.

## Overview

PowerGym CRM connects a public-facing site for prospective members with dedicated workspaces for club administrators, managers, trainers, and clients.

### Features

- **Public Website (`/`)**
  - Club overview, operating hours, training zones, and active working equipment
  - Live membership plans with pricing, duration, and visit limits
  - Interactive weekly class schedule with real-time slot availability
  - Trainer showcase with average ratings and client reviews
  - Registration and login pages with role-based redirection
- **Admin & Manager Portal (`/admin/*`)**
  - **Analytics Dashboard (`/admin`)**: active memberships, trainer count, monthly revenue, 30-day revenue chart, payment method breakdown, hourly gym load (07:00–22:00), equipment status, upcoming maintenance alerts, and system notifications
  - **Reception (`/admin/reception`)**: client check-in / check-out tracking, active visitors list, and class booking attendance updates (`attended` / `no_show`)
  - **Users (`/admin/users`)**: searchable, sortable, paginated user directory with role/status filters, user creation, and account archiving/activation
  - **Memberships & Payments (`/admin/memberships`)**: tariff CRUD, membership sales with discount support, 1–14 day freeze/unfreeze/cancel workflows, one-off payments, and payment history
  - **Schedule (`/admin/schedule`)**: weekly schedule management with trainer/room conflict detection, class cancellation with automated client notifications, plus gym zone and class type management
  - **Equipment (`/admin/equipment`)**: inventory CRUD, category management, broken-equipment alerts, and maintenance log with total expense tracking
- **Trainer Portal (`/trainer/*`)**
  - Personal schedule, session roster, and attendance marking (`/trainer`)
  - Client roster and training program assignment (`/trainer/clients`)
  - Multi-day training program builder and exercise library with equipment availability flags (`/trainer/programs`)
- **Client Portal (`/client/*`)**
  - Profile management (height, weight, fitness goal), active membership status, and online membership purchase (`/client`)
  - Class booking and cancellation (enforcing the 2-hour cutoff rule) + trainer reviews after attended sessions (`/client/bookings`)
  - Assigned training programs, workout logging, and completion progress tracking (`/client/programs`)
  - Payment receipts and personal notifications inbox (`/client/payments`)

## Tech Stack

- **Backend**: Python 3.12, Flask 3.0, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-JWT-Extended, Flask-Bcrypt, Flask-CORS, PyMySQL, Gunicorn, Pytest
- **Frontend**: React 19, Vite 8, React Router 7, Tailwind CSS 3, Axios, React Hook Form, Zod
- **Infrastructure**: Docker, Docker Compose, MySQL 8.0, Nginx 1.27

## Project Structure

```text
.
├── docker-compose.yml              # Multi-service orchestration (db, backend, frontend)
├── .env.example                    # Environment variable template
├── README.md
└── PowerGym_CRM_git/
    ├── backend/
    │   ├── Dockerfile
    │   ├── entrypoint.sh           # Waits for MySQL, runs migrations & seed
    │   ├── requirements.txt
    │   ├── config.py
    │   ├── run.py
    │   ├── seed.py                 # Idempotent demo data seeder
    │   ├── migrations/             # Alembic schema migrations
    │   ├── tests/                  # Pytest integration/API tests
    │   └── app/
    │       ├── __init__.py         # Flask app factory
    │       ├── commands.py         # Flask CLI tasks (membership expiration)
    │       ├── models/             # SQLAlchemy models
    │       └── routes/             # REST API blueprints
    └── frontend/
        ├── Dockerfile              # Multi-stage Node build -> Nginx serve
        ├── nginx.conf              # SPA fallback + /api reverse proxy
        ├── package.json
        └── src/
            ├── api/                # Axios client & JWT refresh interceptors
            ├── components/         # Layout, DataTable, ScheduleCalendar, ProtectedRoute
            ├── context/            # AuthContext
            └── pages/              # Public, Auth, Admin, Trainer, Client pages
```

## Quick Start (Docker Compose)

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2+

### 1. Configure environment (optional)

`docker-compose.yml` ships with working defaults, so you can launch immediately without creating `.env`. To customize ports, database credentials, or secrets:

```sh
cp .env.example .env
```

### 2. Build and start all services

```sh
docker compose up -d --build
```

On startup, the `backend` container automatically:
1. Waits until `mysql:8.0` passes its health check.
2. Applies all Alembic migrations (`flask db upgrade`).
3. Runs the idempotent seeder (`python seed.py`).
4. Starts Gunicorn on port `5000`.

### 3. Open the application

- **Website & CRM (Frontend)**: http://localhost:5173
- **Backend Health Check**: http://localhost:5000/api/health
- **MySQL**: `localhost:3306` (database: `powergym_db`)

## Demo Accounts

The initial database seed creates ready-to-use accounts for all roles:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@powergym.com` | `admin123` |
| **Manager** | `manager@powergym.com` | `manager123` |
| **Trainer** | `trainer1@powergym.com` | `trainer123` |
| **Client** | `client@powergym.com` | `client123` |

> Tip: The `/login` page also includes quick-fill buttons for Admin, Trainer, and Client demo credentials.

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `DB_USER` | `root` | MySQL username |
| `DB_PASSWORD` | `M27082008s$` | MySQL password (also used as root password) |
| `DB_NAME` | `powergym_db` | MySQL database name |
| `DB_PORT` | `3306` | Exposed MySQL host port |
| `BACKEND_PORT` | `5000` | Exposed Flask/Gunicorn host port |
| `FRONTEND_PORT` | `5173` | Exposed Nginx frontend host port |
| `JWT_SECRET_KEY` | `super-secret-powergym-key-2026` | Secret key for signing JWT tokens |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed CORS origins |
| `RUN_SEED` | `true` | Run `seed.py` automatically on container start |

## Useful Commands

```sh
# Check container status
docker compose ps

# Follow service logs
docker compose logs -f

# Run backend test suite (isolated in-memory SQLite)
docker compose exec backend pytest -v

# Run background membership expiration & expiring-soon notification job
docker compose exec backend flask update-membership-statuses

# Stop containers (preserves database volume)
docker compose down

# Stop containers and wipe database volume
docker compose down -v
```

## Local Development (Without Docker)

### Backend

```sh
cd PowerGym_CRM_git/backend
python -m venv .venv
# Activate venv, then:
pip install -r requirements.txt
flask db upgrade
python seed.py
flask run --port 5000
```

### Frontend

```sh
cd PowerGym_CRM_git/frontend
npm install
npm run dev
```

When running outside Docker, the frontend automatically falls back to `http://localhost:5000/api` unless `VITE_API_URL` is set.

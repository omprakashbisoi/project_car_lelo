# CarLelo V2 — Decoupled Django REST Framework Backend

Modern, production-ready REST API backend for **CarLelo** (Used-Car Marketplace) designed for Desktop Web (React) and Mobile Apps.

## Quick Start (Local Development)

```bash
cd backend
cp .env.example .env
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/Mac: source .venv/bin/activate
pip install -r requirements/base.txt
python manage.py migrate
python manage.py seed_catalog
python manage.py runserver
```

## API Documentation
- Swagger UI: `/api/v1/docs/`
- ReDoc: `/api/v1/redoc/`
- OpenAPI Schema: `/api/v1/schema/`

## Running Automated Tests
```bash
cd backend
pytest
```

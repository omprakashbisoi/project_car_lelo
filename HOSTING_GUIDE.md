# Car Lelo — Hosting & Deployment Guide

This guide explains how to host the **Car Lelo** project on modern cloud platforms or using Docker.

---

## 🚀 Option 1: Deploy on Render (Recommended & Free Tier Friendly)

Render is one of the easiest platforms to host a Django application with MySQL or PostgreSQL.

### Step 1: Create a Managed MySQL Database
1. Go to [Render.com](https://render.com) and create an account.
2. Click **New +** → **PostgreSQL** or connect an external managed MySQL database (such as [Aiven](https://aiven.io) or [Clever Cloud](https://www.clever-cloud.com) for free MySQL).
3. Copy your database connection URL (e.g. `mysql://user:password@host:port/dbname`).

### Step 2: Deploy Web Service
1. Click **New +** → **Web Service**.
2. Connect your GitHub repository (`project_car_lelo`).
3. Set the following settings:
   * **Name:** `car-lelo`
   * **Environment:** `Python 3`
   * **Build Command:** 
     ```bash
     pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate
     ```
   * **Start Command:** 
     ```bash
     gunicorn car_lelo_main.wsgi:application
     ```
4. Under **Environment Variables**, add:
   * `SECRET_KEY`: (A random secure string)
   * `DEBUG`: `False`
   * `ALLOWED_HOSTS`: `car-lelo.onrender.com,localhost`
   * `DATABASE_URL`: `your_mysql_database_url`
   * `EMAIL_HOST_USER`: `your_gmail_address@gmail.com`
   * `EMAIL_HOST_PASSWORD`: `your_16_char_gmail_app_password`
5. Click **Deploy Web Service**!

---

## 🚂 Option 2: Deploy on Railway

Railway supports both Django and MySQL with 1-click provisioning:

1. Go to [Railway.app](https://railway.app).
2. Click **New Project** → **Provision MySQL**.
3. In the same project, click **New** → **GitHub Repo** → Select `project_car_lelo`.
4. Railway will automatically detect the `Procfile` and `requirements.txt`.
5. Under service **Variables**, link the MySQL database variables (`${{MySQL.DATABASE_URL}}` as `DATABASE_URL`) and set `SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS=*`.
6. Add a deploy step to run `python manage.py migrate`.

---

## 🐳 Option 3: Run with Docker Locally or on a VPS

To run the complete stack (Django app + MySQL 8 container) with a single command:

```bash
docker-compose up --build -d
```

Run migrations inside the container:
```bash
docker exec -it car_lelo_web python manage.py migrate
```

Create an admin superuser:
```bash
docker exec -it car_lelo_web python manage.py createsuperuser
```

Your app will be live at `http://localhost:8000`!

---

## 🔒 Important Security Reminders

1. **Google Gmail App Password:**
   * Never commit your real Google password or App Password to GitHub.
   * If you have exposed `awixrdpgrutiwrqz` previously, go to your [Google Account App Passwords](https://myaccount.google.com/apppasswords), revoke the old password, and generate a new one. Put the new password only inside your private `.env` file or cloud dashboard environment variables.
2. **DEBUG Mode in Production:**
   * Always set `DEBUG=False` in production. WhiteNoise is already configured to serve your static files securely.

# Luxmor Restaurant — Manager (Operations) Module

The manager dashboard for Luxmor Restaurant, extracted as a standalone app: staff sign-in,
order queue, kitchen board, stock, delivery partners and riders, staff accounts, and settings.

```
Luxmor_Manager/
  backend/      Django REST API (Python 3.12+)
    config/       settings, URLs
    menu/         public menu (/api/menu/) and its seed data
    ops/          staff sign-in, orders, stock, partners, riders, assignments, staff, settings
    common/       readable error messages
  frontend/     React + Vite app (Node 22.12+)
    login.html    staff sign-in page  -> start here
    admin.html    manager dashboard
    src/admin/    the manager module
    src/login/    sign-in page entry
    src/shared/   password-change component
  tests/e2e/    browser test for the whole UI (optional)
```

## 1. Start the backend

Windows (PowerShell):

```powershell
cd backend
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

macOS / Linux:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

The API runs at http://127.0.0.1:8000/api/. It uses SQLite (`backend/db.sqlite3`), so nothing else
needs installing. `seed_demo` loads the menu, two branches, sample stock, a delivery partner with
riders, and three sample orders.

## 2. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173/** (it goes to the sign-in page).

Sign in with the demo manager account:

- Username: `manager`
- Password: `Luxmor#2026`

A delivery partner login (`swiftriders` / `Partner#2026`) is refused by the manager, as intended.

## 3. Use it

- **Dashboard**: totals and branch/status breakdown.
- **Order Management**: the order queue. Open an order to accept it, reject a new one, or move it
  through Preparing and Ready. Use **New Order** to create one from the menu.
- **Kitchen Operations**: the kitchen board (Accepted, Preparing, Ready).
- **Stock Management**: add, edit, adjust quantity, and delete stock items.
- **Delivery Partners**: add a partner with its login, add riders in the API or Django admin,
  assign a ready order to a rider, and move deliveries through pickup, out for delivery and complete.
- **Staff Accounts**: create kitchen logins and remove access. Change your own password with a
  code sent to your mobile number.
- **Settings**: cafe profile and preferences.

Django admin (for branches, riders, and anything else): http://127.0.0.1:8000/admin/ — create a
superuser with `python manage.py createsuperuser`.

## Tests

```bash
cd backend
python manage.py test ops menu      # 24 API tests
```

Browser test (optional): with both servers running, see `tests/e2e/README.md`.

## Notes

- **Change the demo passwords** before real use, and remove the demo accounts if you do not need them.
- **Password-change codes** print in the backend window (`SMS_BACKEND=console`). To send real SMS,
  add a gateway in `backend/ops/sms.py`.
- **Production**: copy `backend/.env.example` to `backend/.env`, set `DEBUG=False` and a 50+ character
  `SECRET_KEY`, set `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`, and serve the frontend with
  `npm run build` behind a web server. For MySQL, set `DB_ENGINE=mysql` and install
  `mysqlclient`.
- **Riders have no login** in this module. They are managed by the owner and assigned by the manager.
  Delivery partner accounts can sign in only to a future partner app, not to this manager.
- The **Order ID** column in the order queue shows the internal number. The delivery and detail
  screens show the platform order ID (for example `DEMO-1001`), as in the original design.
- Orders from Swiggy and Zomato are not connected. Orders are created by the manager or by an API client.

# Courtside — Indoor Sports Facility Booking & Management System

A Dockerized full-stack booking application for an indoor sports facility. It is designed to demonstrate the core requirements of DevOps Assignment 03: a working web app, a separate database service, containerization, container networking, persistent storage, environment configuration and deployment evidence.

## Technology stack

- **Frontend:** React, JavaScript, Vite, React Router, Axios
- **Backend:** Node.js, Express REST API, JWT, bcrypt
- **Database:** MySQL 8.4
- **Deployment:** Docker, Docker Compose, Nginx

## Facility resources

There are four physical resources: Pickleball Court, Red Padel Court, Blue Padel Court and one shared Indoor Ground for Cricket/Futsal. Cricket and Futsal therefore block the same physical resource. The two padel courts are independent.

Initial per-30-minute prices:

| Resource | Daytime | Lights-on |
|---|---:|---:|
| Pickleball | Rs. 500 | Rs. 700 |
| Red Padel | Rs. 1,000 | Rs. 1,200 |
| Blue Padel | Rs. 1,000 | Rs. 1,200 |
| Indoor Ground | Rs. 700 | Rs. 900 |

The admin can edit prices, opening/closing times, pricing period boundaries and the advance percentage. New bookings use current rates; a booking stores its calculated total so later price changes do not alter it.

## Main features

- Customer registration and login; JWT-protected customer and admin routes.
- Live slot quote and availability checks in 30-minute increments.
- Same-time booking is permitted when the current slot is still available; past slots are rejected.
- MySQL slot rows have a unique `(court_id, booking_date, slot_start)` key. Booking creation is transactional, so concurrent attempts cannot occupy the same court slot.
- Customer bookings and admin walk-in bookings use the same conflict and pricing checks.
- Booking extension checks the next slots and adds only the incremental charge.
- 10% advance calculation and 90% cash balance. The included advance flow is explicitly a **sandbox simulation**; it does not charge a real card or move real money.
- Admin booking status management, walk-in bookings, price management and facility timing settings.

## Project structure

```text
indoor-sports-booking/
├── backend/
│   ├── src/
│   │   ├── config/       # MySQL pool
│   │   ├── controllers/  # API handlers
│   │   ├── middleware/  # Authentication and authorization
│   │   ├── routes/       # REST API routes
│   │   ├── services/     # Booking, pricing, availability, payment logic
│   │   ├── utils/
│   │   └── server.js
│   ├── tests/
│   └── Dockerfile
├── database/init/        # Schema and seed SQL (runs on first DB initialization)
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── utils/
│   ├── Dockerfile
│   └── nginx.conf
├── docker-compose.yml
├── .env.example
└── README.md
```

## Run with Docker Compose

### 1. Requirements

Install Docker Desktop (Windows/macOS) or Docker Engine with the Compose plugin (Linux). Start the Docker service.

### 2. Configure environment variables

Copy the example file:

```bash
# Windows PowerShell
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Edit `.env`. Replace all example passwords and the JWT secret with strong private values. Do not commit `.env` to source control.

The initial admin account is created by the backend at startup from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. Defaults in `.env.example` are placeholders and must be changed before use.

### 3. Build and start

Run from the project root:

```bash
docker compose up -d --build
```

Open **http://localhost:3000**.

The three services are:

| Service | Container role | Internal communication |
|---|---|---|
| `frontend` | React production build served by Nginx | Browser uses port 3000; Nginx proxies `/api` to `backend:5000` |
| `backend` | Express REST API | Connects to MySQL using host `db` |
| `db` | MySQL 8.4 | Persists data in `mysql_data` volume |

### 4. Development admin

Use the email and password configured in `.env` as `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The backend creates this admin account only if that email does not already exist. Change the credentials before deployment and keep `.env` private.

## Useful Docker commands

```bash
# List running containers
docker compose ps

# Follow logs
docker compose logs -f

# View one service
docker compose logs -f backend

# Rebuild and restart
docker compose up -d --build

# Stop containers (keeps database volume)
docker compose down

# Restart services
docker compose restart

# Inspect the Compose network
docker network ls
docker network inspect indoor-sports-booking_sports-net

# Inspect persistent volumes
docker volume ls
docker volume inspect indoor-sports-booking_mysql_data

# Open a shell in the backend container
docker compose exec backend sh

# Open MySQL shell
docker compose exec db mysql -u root -p indoor_sports
```

**Important:** `docker compose down -v` deletes the persistent database volume. Do not use `-v` when demonstrating persistence.

## Database persistence demonstration

1. Create a booking in the website.
2. Stop and remove containers without deleting volumes: `docker compose down`.
3. Start again: `docker compose up -d`.
4. Open the website and check the booking still exists.
5. Optionally inspect rows in MySQL using the command above.

The named `mysql_data` volume stores MySQL data outside the database container lifecycle.

## API overview

All endpoints are under `/api`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Backend health check |
| POST | `/auth/register` | Public | Customer registration |
| POST | `/auth/login` | Public | Login and JWT |
| GET | `/auth/me` | Logged in | Current account |
| GET | `/courts` | Public | Courts, rates and facility settings |
| GET | `/availability` | Public | Occupied slots for a court/date |
| GET | `/bookings/quote` | Public | Price and availability quote |
| GET/POST | `/bookings` | Logged in | List or create bookings |
| GET | `/bookings/:id` | Owner/admin | Booking details and payments |
| POST | `/bookings/:id/extend` | Owner/admin | Extend booking |
| PATCH | `/bookings/:id/status` | Admin | Update status |
| POST | `/payments/:id/advance/sandbox` | Owner/admin | Record sandbox advance |
| POST | `/payments/:id/cash-balance` | Admin | Record cash balance |
| GET | `/admin/dashboard` | Admin | Dashboard metrics |
| GET | `/admin/resources` | Admin | Pricing and settings |
| PUT | `/admin/pricing` | Admin | Update court rates |
| PUT | `/admin/settings` | Admin | Update facility times and advance percent |
| PUT | `/admin/courts/:id/active` | Admin | Enable or disable a resource |
| GET | `/admin/payments` | Admin | Payment register |

## Run checks locally (optional)

You can run the backend and frontend separately if Node.js 22+ is installed.

```bash
cd backend
npm install
npm test
npm start
```

In another terminal:

```bash
cd frontend
npm install
npm run build
npm run dev
```

For local non-Docker development, set `VITE_API_URL` to your backend URL (for example `http://localhost:5000/api`) before starting Vite, and configure the backend database variables. The Docker/Nginx deployment is the intended integrated path.

## Assignment 03 evidence checklist

Capture your own screenshots after running the application; screenshots in a report must show your actual running implementation.

- [ ] Homepage and sports/court selection.
- [ ] Customer registration/login.
- [ ] Booking form and live price quote.
- [ ] Successful booking and booking status.
- [ ] Customer's My Bookings page.
- [ ] Admin dashboard and status update.
- [ ] Admin walk-in booking form.
- [ ] Admin pricing and facility-hours settings.
- [ ] `docker compose ps` showing all three containers healthy/running.
- [ ] `docker compose images` showing built images.
- [ ] `docker network ls` and network inspection showing the Compose network.
- [ ] `docker volume ls` and volume inspection showing `mysql_data`.
- [ ] `.env` file/configuration (hide or blur secret values).
- [ ] Website open at `http://localhost:3000`.
- [ ] Backend-to-MySQL and frontend-to-backend communication.
- [ ] Database persistence after `docker compose down` followed by `docker compose up -d`.

See [VERIFICATION.md](VERIFICATION.md) for the checks completed in the packaging workspace and the checks that still need to be run on a computer with Docker and package-registry access.

## Known scope and production notes

- The advance-payment button is a development sandbox record only. A real online payment requires a merchant account, gateway credentials, webhook verification and provider-specific integration. Never treat this sandbox action as a real financial transaction.
- The booking system currently disallows a single booking that crosses midnight. Split such a request into separate date bookings.
- The facility is configured initially for 08:00–00:00, daytime from 08:00 and lights-on from 18:00. These values are editable in the admin area.
- Before using this for a real business, add production-grade rate limiting, email/SMS notifications, password reset, audit/security review, HTTPS, backups and a real payment gateway.

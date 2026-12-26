# CampusLedger

Campus fees, clubs, events and support tickets in one full-stack app: admins import students and issue fee requests, students pay (simulated) and follow clubs and events, and everything updates in real time.

> **Payments are simulated.** No money moves and no real gateway is connected. See [Known limitations](#known-limitations-and-roadmap).

## Screenshots

Made-up data. The small red account book is Bahi, the mascot: it covers its eyes while you type a password.

| Sign in | Student home |
|---|---|
| ![Sign in page with Bahi covering its eyes](docs/screenshots/login.png) | ![Student home with the total due](docs/screenshots/student-home.png) |
| **Club events, as the leader** | **Admin: raising a fee** |
| ![Robotics Club events](docs/screenshots/club-events.png) | ![Fee form and the fees already raised](docs/screenshots/admin-fees.png) |

<img src="docs/screenshots/student-home-phone.png" alt="Student home on a phone in dark mode" width="260">

## Features

**Admin**
- Import students from a CSV (`fullName, email, year, branch, joinDate`). Each student gets a generated first-login password, which the admin downloads once; the stored copy is deleted on download.
- Create a fee request for a year and branch. A pending fee is created for every active matching student already imported, and they are notified live.
- Browse a dashboard by year, then branch, then student, with each student's fee history and totals.
- Create clubs and assign a club leader and co-leader.
- Take, answer and resolve support tickets.

**Student**
- See pending fees and fees by semester, pay a fee and get a receipt, and browse payment history. A late payment is flagged.
- Join a club by request; leaders and co-leaders accept or reject requests and send an invite broadcast.
- Leaders and co-leaders publish, edit and delete club events (free or priced) and see revenue and registration counts.
- Register for or leave an event; pay for priced events.
- Chat live with your club (members only; messages are not stored).
- Raise support tickets (up to 5 open at a time), chat with an admin and close them.
- Receive real-time notifications for new fees, club events and ticket replies.

**Platform**
- Stateless JWT login; a forced password change on first login for imported students. Changing a password invalidates every older token, and repeated failed logins are throttled.
- Role-based access (`ADMIN`, `STUDENT`) plus club leader rules, a single JSON error format, request validation.
- Payments are protected against double payment with a database row lock.
- Swagger UI for the API, a health endpoint, and Docker packaging.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Java 21, Spring Boot 4 (Web MVC, Security, Data JPA, Validation, WebSocket/STOMP, Actuator), JJWT, OpenCSV, springdoc-openapi |
| Database | PostgreSQL 16 |
| Frontend | React, TypeScript, Vite, Tailwind CSS, STOMP over SockJS |
| Tests | JUnit 5, Mockito, Spring Boot Test with MockMvc on H2 (backend); Vitest (frontend) |
| Delivery | Docker, Docker Compose, nginx, GitHub Actions |

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>React SPA"] -- "HTTPS/HTTP + JWT" --> API
    Browser -- "SockJS / STOMP + JWT" --> WS
    subgraph Backend["Spring Boot backend"]
        API["REST controllers"] --> Svc["Services"]
        WS["STOMP endpoint<br/>/ws"] --> Chat["Club chat handler"]
        Svc --> Repo["JPA repositories"]
        Svc -- "publish after commit" --> Events["Spring events"]
        Events --> Push["Realtime listener"]
        Push --> WS
        Svc --> Pay["PaymentProcessor<br/>(Manual, simulated)"]
    end
    Repo --> DB[("PostgreSQL")]
    Nginx["nginx<br/>serves the SPA"] -.-> Browser
```

## Quick start (Docker)

Requires Docker with Compose.

```bash
git clone https://github.com/anujpi/CampusLedger.git
cd CampusLedger
cp .env.example .env
# edit .env: set JWT_SECRET (openssl rand -base64 48) and DB_PASSWORD
docker compose up --build
```

Open <http://localhost:5173>. The API is on <http://localhost:8080> and Swagger UI on <http://localhost:8080/swagger-ui.html>.

**First login.** On first start the backend creates an admin from `ADMIN_EMAIL` (default `admin@campusledger.dev`). If `ADMIN_PASSWORD` is blank, a random password is generated and printed once in the backend log:

```bash
docker compose logs backend | grep "Bootstrap admin"
```

You are asked to change it at first login. Then import a CSV of students, create a fee request, and sign in as an imported student (their one-time passwords come from the CSV download).

The Postgres container is not published to the host, so it cannot clash with a local PostgreSQL on port 5432. Stop everything and delete the data volume with `docker compose down -v`.

## Run without Docker

Needs JDK 21, Node 22 and a PostgreSQL 16 database.

```bash
# 1. database (host port 5433 here so it does not collide with a local PostgreSQL on 5432)
docker run -d --name cl-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=campusledger -p 5433:5432 postgres:16

# 2. backend (from backend/)
export JWT_SECRET="$(openssl rand -base64 48)"
export DB_URL=jdbc:postgresql://localhost:5433/campusledger DB_PASSWORD=postgres
./mvnw spring-boot:run

# 3. frontend (from frontend/)
npm ci && npm run dev        # http://localhost:5173, API URL from VITE_API_URL (default http://localhost:8080)
```

Time zone: the backend sets the JVM default time zone from `APP_TIMEZONE` (default `Asia/Kolkata`) before it connects, because PostgreSQL 16 rejects legacy zone names such as `Asia/Calcutta`. No `-Duser.timezone` option is needed.

## Configuration

All backend settings come from environment variables (see [.env.example](.env.example)).

| Variable | Default | Purpose |
|---|---|---|
| `JWT_SECRET` | none, required | HMAC signing key, at least 32 bytes. The app refuses to start without it |
| `JWT_EXPIRATION_MINUTES` | `1440` | Token lifetime |
| `DB_URL` | `jdbc:postgresql://localhost:5432/campusledger` | JDBC URL |
| `DB_USERNAME` / `DB_PASSWORD` | `postgres` / empty | Database credentials (also used to create the Compose database) |
| `DDL_AUTO` | `update` | Hibernate schema mode |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Browser origins for REST and WebSocket |
| `ADMIN_EMAIL` | `admin@campusledger.dev` | Bootstrap admin login |
| `ADMIN_PASSWORD` | blank | Blank means generate one and log it once |
| `PAYMENT_GATEWAY` | `MANUAL` | Payment processor; only `MANUAL` (simulated) exists |
| `APP_TIMEZONE` | `Asia/Kolkata` | JVM default time zone |
| `VITE_API_URL` | `http://localhost:8080` | Frontend build argument; a URL the browser can reach |

## API

Interactive documentation is generated by springdoc: <http://localhost:8080/swagger-ui.html> (OpenAPI JSON at `/v3/api-docs`). Authenticate with `POST /api/auth/login`, then send `Authorization: Bearer <token>`.

| Area | Base path |
|---|---|
| Auth | `/api/auth` |
| Admin (students CSV, fee requests, dashboards, tickets) | `/api/admin/**` |
| Student (fees, payments, tickets, dashboard) | `/api/student/**` |
| Clubs | `/api/club/**` |
| Events | `/api/event/**` |
| Tickets (shared) | `/api/chatbox/**` |
| Health | `/actuator/health` |

Errors always look like `{ timestamp, status, error, message, path, fieldErrors? }`.

## Tests

```bash
cd backend && ./mvnw test        # no database needed: integration tests use in-memory H2
cd frontend && npm run lint && npm run build && npm test
```

Backend tests cover JWT handling, payment rules, ticket authorization, fee fan-out, the WebSocket channel rules, and an end-to-end security test (login, 401, 403, forced password change, error format). CI runs both suites on every push and pull request.

## Project structure

```
backend/                Spring Boot application, one package per feature
  src/main/java/org/anuj/campusledger/
  src/test/
  Dockerfile
frontend/               React + TypeScript SPA (Vite), Dockerfile + nginx.conf
docs/screenshots/       images used in this README
.github/workflows/      ci.yml
docker-compose.yml      db + backend + frontend
.env.example
```

## Design decisions

- **Stateless JWT.** No server sessions; any backend instance can serve any request. A token issued before the user's last password change is refused; there is no per-token revocation.
- **Strategy for payments.** Business rules live in `PaymentService`; charging is a `PaymentProcessor`. Swapping the simulated gateway for a real one is a new class plus one property.
- **Observer for real-time pushes.** Services publish Spring events and one listener pushes after the transaction commits, so a rolled-back change never notifies anyone.
- **Pessimistic lock on payment.** Two simultaneous requests to pay one fee are serialized by a row lock; the second gets `409`.
- **Typed errors.** Services throw `NotFound`, `BadRequest`, `Conflict` or `Forbidden` exceptions and one handler turns them into a single JSON shape, so the frontend has one thing to parse.
- **DTOs at the API edge.** Controllers never return JPA entities.
- **Authorization in the server, not the client.** Ticket access, club roles, forced password change and chat membership are all enforced on the backend, including for WebSocket frames.
- **Configuration from the environment.** No secrets in the repository; the app fails fast on a missing or short JWT secret.

## Known limitations and roadmap

- **Payments are simulated.** `ManualPaymentProcessor` always succeeds. The `PaymentProcessor` interface is the slot for a real gateway such as Razorpay, but none is implemented.
- **No database migrations.** The schema is managed by Hibernate (`ddl-auto=update`). Next step: Flyway and `ddl-auto=validate`.
- **No refresh tokens and no logout on the server.** Signing out only forgets the token in the browser. Changing the password does invalidate older tokens.
- **Login throttling is in memory** (10 attempts per IP and email in 15 minutes), so it covers one instance and must be told the real client IP behind a proxy. Chat and invite broadcasts are not rate limited.
- **No refunds.** A paid event registration cannot be cancelled in the app.
- **Club chat is not persisted.** Messages are relayed live; history is lost on reload.
- **Single instance.** Real-time pushes use Spring's in-memory broker; scaling out needs an external broker.
- **Late imports are not back-charged.** A student imported after a fee was raised does not get that fee, so import students first.
- **Nobody can leave a club or be removed from one.** There is no endpoint or screen for it. `POST /api/club/add/...` lets a leader add a member, but no screen uses it.
- **Limited admin tooling.** Users are created only by CSV import; there is no screen for editing or deactivating them.

_Last updated: 2026-12-26 10:01 IST_

Last updated: 2026-12-26 10:02

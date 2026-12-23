# SlotRush – High-Scale Booking & Transaction Platform

SlotRush is a scalable booking and transaction platform designed to handle high traffic and concurrent booking requests. The project focuses on solving real-world backend engineering challenges such as overselling, race conditions, payment reliability, and performance under heavy traffic.

## Overview

Imagine 10,000 users trying to book 500 available tickets simultaneously. SlotRush aims to handle this situation efficiently while maintaining booking accuracy, data consistency, and a smooth user experience.

The project is being developed to explore and implement scalable backend architecture and distributed system concepts.

## Tech Stack

**Frontend**

- React.js
- Vite
- Tailwind CSS
- Zustand
- React Router
- Axios
- Socket.IO Client

**Backend**

- Node.js
- Express.js
- MongoDB
- Mongoose
- Redis
- Socket.IO
- JWT Authentication

**DevOps & Infrastructure**

- Nginx
- Docker Compose
- AWS
- GitHub Actions
- RabbitMQ
- Redis
- Prometheus & Grafana (planned)
- k6 load testing (planned)

## Key Features and Engineering Goals

- User authentication and authorization
- Event and resource management
- Booking and reservation management
- Prevention of overselling during concurrent bookings
- Redis-based caching and rate limiting
- Real-time booking updates using WebSockets
- Idempotent payment and booking operations
- Payment gateway integration
- Queue-based background processing
- Load balancing and horizontal scaling
- Monitoring and performance testing

_These are project goals; individual features will be marked complete as they are implemented._

## System Architecture

The project will initially follow a modular monolith architecture, keeping different business modules organized while allowing future service separation.

```text
SlotRush/
│
├── backend/
│   └── src/
│       ├── config/
│       ├── middleware/
│       ├── modules/
│       │   ├── auth/
│       │   ├── users/
│       │   ├── events/
│       │   ├── bookings/
│       │   ├── payments/
│       │   ├── notifications/
│       │   ├── waitlist/
│       │   └── analytics/
│       ├── queues/
│       ├── sockets/
│       ├── services/
│       └── utils/
│
├── frontend/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── routes/
│       ├── services/
│       ├── store/
│       └── utils/
│
└── tests/
    ├── unit/
    ├── integration/
    ├── load/
    └── fixtures/
```

## Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB
- Redis
- Docker Compose (for the full local stack)
- Git

### Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/SlotRush.git
cd SlotRush
```

### Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file and configure the required environment variables.

### Frontend Setup

```bash
cd frontend
npm install
```

Configure the frontend environment variables as required.

_Run commands and configure environment variables as the corresponding application components are implemented._

### Current setup status

Implementation work for phases 1 through 10 is complete. SlotRush includes authentication, event discovery and management, transactional reservations, Razorpay checkout, realtime notifications, waitlists, an admin dashboard, Redis-backed coordination, RabbitMQ notification delivery, Docker/Nginx deployment, Prometheus metrics, and CI checks. The k6 scenario is ready but has not been run, so there are no load or capacity results claimed.

`GET /api/health/live` checks that the HTTP process responds. `GET /api/health` checks MongoDB readiness and returns HTTP 503 until MongoDB is connected. Redis is reported as connected, disconnected, or disabled; it is optional during local development.

When running with `npm run dev:backend`, start MongoDB as a replica set first or the API will start in degraded mode and database-backed pages will return 503. Redis and RabbitMQ are optional for local development; the app falls back to in-memory rate limits and direct notification delivery. `docker compose up --build` starts all required services together.

Authentication endpoints are `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`. Registration only creates regular user accounts. The admin role must be assigned through trusted administration tooling.

Public event endpoints are `GET /api/events` and `GET /api/events/:eventId`. Admin event management uses `GET /api/events/admin`, `GET /api/events/admin/:eventId`, `POST /api/events`, `PATCH /api/events/:eventId`, and `DELETE /api/events/:eventId`. Delete is a cancellation so event history and future booking references remain intact. `priceAmount` is stored in the smallest unit defined by the three-letter `currency` code.

Booking endpoints are `POST /api/bookings`, `GET /api/bookings`, `GET /api/bookings/:bookingId`, and `POST /api/bookings/:bookingId/cancel`. Reservation creation requires an `Idempotency-Key` header and holds inventory for 10 minutes. MongoDB transactions require MongoDB Atlas or a replica set.

Notifications are available at `GET /api/notifications`, `POST /api/notifications/read-all`, and `POST /api/notifications/:notificationId/read`. Waitlist endpoints are `GET /api/waitlist`, `POST /api/waitlist`, and `DELETE /api/waitlist/:entryId`. Admin endpoints include `GET /api/analytics/overview`, `GET /api/users`, `PATCH /api/users/:userId/role`, `GET /api/bookings/admin`, and `GET /api/payments/admin`.

For the current setup, install the root formatting tool and application dependencies:

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

Then start the applications from the repository root:

```bash
npm run dev:backend
npm run dev:frontend
```

The backend uses `backend/.env` and defaults to port 5000. The frontend uses `frontend/.env` and defaults to port 5173. Copy values from the `.env.example` files as needed. Run `npm run format` or `npm run format:check` from the root to format or check the code.

### Docker Compose deployment

Copy `.env.example` to `.env`, set private JWT/RabbitMQ/metrics secrets and a strong Grafana password, then start the stack:

```bash
docker compose up --build
```

Open `http://localhost:8080`. Compose starts MongoDB as a single-node replica set, Redis, RabbitMQ, the API, and the Nginx frontend/reverse proxy. To run multiple API containers behind Nginx:

```bash
docker compose up --build --scale api=3
```

Nginx keeps Socket.IO polling sessions on the same API instance. Redis backs shared rate limits and Socket.IO broadcasts across API instances; RabbitMQ carries durable notification delivery with a dead-letter queue. A single MongoDB container is suitable for local development, not a highly available production database. Use managed MongoDB, Redis, RabbitMQ, and production secrets for production.

### Deploying SlotRush to Vercel

SlotRush has two Vercel projects in this repository. Import the GitHub repository twice and set the Root Directory to `frontend` for the website project and `backend` for the API project. The frontend project builds the Vite `dist` output; `frontend/vercel.json` supports React Router deep links. The backend project uses `backend/api/[...path].js` for the API and Socket.IO WebSocket endpoint.

Before deploying, create a MongoDB Atlas database configured as a replica set and allow network access from the deployed API. In the backend Vercel project's Production environment, configure:

- `MONGODB_URI` with the Atlas connection string, including a database name.
- `JWT_SECRET` with a long random secret.
- `CLIENT_ORIGIN` with the exact production frontend origin, such as `https://slotrush.vercel.app`.
- `CRON_SECRET` with a long random secret for the reservation cleanup schedule.
- `AUTH_COOKIE_SAME_SITE=none` when using the separate default Vercel domains; use HTTPS. If you put the frontend and API under the same custom registrable domain, `lax` is suitable.
- Optional integration values such as `REDIS_URL` and the Razorpay keys when those services are configured.

Do not configure `RABBITMQ_URL` for this serverless backend: Vercel functions do not keep a RabbitMQ consumer running between requests. Notifications use direct delivery when no queue consumer is running. Redis is optional for one deployment instance; configure it for shared rate limits and Socket.IO broadcasts across function instances.

In the frontend Vercel project's Production environment, set `VITE_API_URL` to the backend deployment origin plus `/api`, for example `https://slotrush-api.vercel.app/api`. Redeploy the frontend after setting it. The Vercel cleanup schedule runs every 15 minutes; a reservation can remain counted against inventory until that cleanup runs, although payment confirmation already rejects an expired reservation. Vercel WebSocket sessions reconnect when their function instance reaches its duration limit.

The backend function and deployment configuration are in this repository, but Vercel still needs to be connected to the GitHub repository and MongoDB needs a hosted connection string. The local `backend/.env` URI points at the developer machine and cannot be used by Vercel. Never commit `.env` files or put backend secrets in `VITE_` variables.
Prometheus is available at `http://localhost:9090`; Grafana is at `http://localhost:3000` with the `SlotRush` dashboard provisioned automatically. Replace the metrics token and Grafana password in `.env` before using the monitoring ports outside local development. The API’s `/metrics` endpoint requires the configured bearer token in production.

Run the booking load scenario against a disposable published event and a test account:

```bash
k6 run -e LOAD_USER_EMAIL=user@example.com -e LOAD_USER_PASSWORD=your-test-password -e LOAD_EVENT_ID=your-event-id tests/load/booking.js
```

Set `API_BASE_URL`, `VUS`, and `DURATION` to change the target and workload. The scenario counts successful reservations and expected sold-out responses; it does not imply any capacity result until it is run.

## Development Roadmap

- [x] Initial project structure
- [x] Backend configuration
- [x] Frontend configuration
- [x] Authentication system
- [x] Event management
- [x] Booking and reservation system
- [x] Concurrent booking protection
- [x] Razorpay payment orders, signature verification, capture, and webhook handling
- [x] Private real-time notifications and event availability updates
- [x] Ordered event waitlists with expiring reservation offers
- [x] Admin analytics, event operations, user role management, and booking/payment views
- [x] Redis caching and shared rate limiting
- [x] Distributed Socket.IO adapter
- [x] RabbitMQ notification queue and dead-letter queue
- [x] Docker configuration
- [x] Nginx load balancing
- [x] Prometheus metrics and Grafana dashboard
- [x] CI checks and container smoke test workflow
- [x] k6 booking load scenario
- [ ] Run load tests against a disposable event and record results
- [ ] Production deployment

### Razorpay payments

Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `backend/.env` using Razorpay test credentials. Configure the webhook URL as `https://<your-api-host>/api/payments/webhook` and subscribe to `payment.captured` and `payment.failed`. The browser only receives the public key ID; order creation and verification use the server credentials. A captured payment whose reservation has already ended is sent for a full refund; if the gateway cannot accept the refund request, the payment remains marked `refund_pending` for reconciliation. Live Razorpay checkout needs configured credentials and was not exercised in local tests.

## Project Objective

The main objective of SlotRush is to build a practical, scalable system while gaining hands-on experience with backend engineering, database management, concurrency control, distributed systems, and system design.

## Author

**Rohan Kumar Pathak**

- GitHub: https://github.com/Rohanpathak-18
- Portfolio: https://rohanpathak.space
- LinkedIn: https://www.linkedin.com/in/rohan-pathak-76367b329/

---

_SlotRush is an ongoing learning and development project. Features and architecture will evolve as development progresses._

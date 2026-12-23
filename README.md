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

**DevOps & Infrastructure (Planned)**

- Docker
- Nginx
- AWS
- GitHub Actions
- RabbitMQ
- Prometheus & Grafana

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

Phases 1 through 5 are complete. The backend includes liveness and readiness checks, cookie-based authentication, event search and admin management, and transactional booking reservations with idempotency, cancellation, and expiry recovery. The frontend includes registration, sign-in, event discovery, reservation controls, booking history, and booking details. Payment checkout and the remaining product modules are still being built.

`GET /api/health/live` checks that the HTTP process responds. `GET /api/health` checks MongoDB readiness and returns HTTP 503 until MongoDB is connected. Redis is reported as connected, disconnected, or disabled; it is optional during local development.

Authentication endpoints are `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`. Registration only creates regular user accounts. The admin role must be assigned through trusted administration tooling.

Public event endpoints are `GET /api/events` and `GET /api/events/:eventId`. Admin event management uses `GET /api/events/admin`, `GET /api/events/admin/:eventId`, `POST /api/events`, `PATCH /api/events/:eventId`, and `DELETE /api/events/:eventId`. Delete is a cancellation so event history and future booking references remain intact. `priceAmount` is stored in the smallest unit defined by the three-letter `currency` code.

Booking endpoints are `POST /api/bookings`, `GET /api/bookings`, `GET /api/bookings/:bookingId`, and `POST /api/bookings/:bookingId/cancel`. Reservation creation requires an `Idempotency-Key` header and holds inventory for 10 minutes. MongoDB transactions require MongoDB Atlas or a replica set; a local MongoDB replica set named `rs0` matches the example URI. Payment checkout is the next phase, so reservations remain pending payment until they expire or are cancelled.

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
- [ ] Redis integration
- [ ] Distributed real-time scaling adapter
- [ ] Message queue integration
- [ ] Docker configuration
- [ ] Load balancing
- [ ] Automated testing and load testing
- [ ] Deployment and monitoring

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

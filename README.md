# Babaji Shivram Event Portal

Runnable Node.js/React event management assignment implementation.

## Stack

- Express 5 API
- Prisma ORM with SQLite (versioned relational schema)
- Zod validation
- Multer photo uploads
- JWT authentication with a single active session
- Socket.io forced logout
- Luxon IANA timezone conversion
- React 19 + Vite
- ESLint

## Prerequisites

- Node.js 20+
- npm 10+

## Setup

From this directory:

```bash
npm install
npm run install:all

cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
npm run db:setup
npm run dev
```

Open http://localhost:5173.

The API runs on http://localhost:4000.

## Demo accounts

| Username | Password | Role |
| --- | --- | --- |
| `admin` | `Admin@123` | Administrator |
| `user` | `User@123` | User |

## API summary

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login` | Login and receive JWT |
| GET | `/api/events?timezone=Asia/Kolkata` | Public published events |
| POST | `/api/events` | Create event with multipart `photos[]` |
| DELETE | `/api/events/:id` | Temporarily delete (admin) |
| DELETE | `/api/events/:id?permanent=true` | Permanently delete (admin) |
| PATCH | `/api/events/:id/restore` | Restore temporary deletion (admin) |
| GET | `/api/events/admin?status=published` | Admin events; statuses `all`, `published`, `waiting`, `deleted` |
| GET | `/api/categories` | Category tree |
| POST | `/api/categories` | Add root or nested category (admin) |

All protected requests require `Authorization: Bearer <token>`.

## Timezone behavior

The API stores `publishAt` in UTC. Event creation accepts local `publishDate`,
`publishTime`, and an IANA `timezone`. Public/admin listings accept an IANA
`timezone` query parameter and return `publishAtLocal` in that zone.

## Single-session behavior

Each login replaces `activeSessionId`. The prior browser is notified over
Socket.io and disconnected. REST middleware also rejects the old JWT, so logout
still works if the browser was offline when the new login occurred.

## Validation

- Event title 3-140 characters; description 10-5000 characters.
- Publish time must be future-dated.
- Category and parent IDs must exist.
- Photos are JPEG, PNG, or WebP; 5 MB maximum each; 10 photos maximum.
- Login is limited to 10 attempts per 15 minutes per IP.

## Checks

```bash
npm run lint
npm test
npm run build
```

## Database

Prisma migrations live in `backend/prisma/migrations`. `npm run db:setup`
generates the Prisma client, deploys migrations, and seeds demo data. The
SQLite database is created at `backend/prisma/dev.db`.

To regenerate a database export for submission:

```bash
sqlite3 backend/prisma/dev.db .dump > event_portal.sql
```

Do not commit `.env` or `node_modules`.

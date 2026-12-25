# Internship Tracker

A full-stack **MERN** (MongoDB, Express, React, Node.js) web app for keeping track of internship applications: where you applied, what stage each one is at, and which deadlines are coming up.

![Dashboard](docs/screenshots/02-dashboard.png)

## Features

- **Accounts:** sign up, log in and log out. Passwords are hashed with bcrypt, sessions use JSON Web Tokens, and each user only ever sees their own applications.
- **Applications:** add, edit and delete applications with company, role, location, status, applied date, next deadline, job link, stipend and notes.
- **Six stages:** Wishlist → Applied → Assessment → Interview → Offer / Rejected, each with its own colour.
- **Search, filter and sort:** search by company, role or location; filter by status; sort by newest, oldest, nearest deadline or company; 10 per page. Filters are kept in the URL, so a filtered view can be bookmarked or refreshed.
- **Dashboard:** totals, applications in progress, interviews and offers, a bar for each stage, and every deadline in the next 7 days ("Tomorrow", "In 3 days").
- **Validation everywhere:** the form checks required fields straight away, and the server checks every field again and returns one message per field, shown under the right input.
- **Security basics:** rate limiting on login and sign-up, security headers (Helmet), CORS limited to the client, a size limit on request bodies, and the same error for a wrong email or a wrong password.
- **Tests:** 14 API tests (Vitest + Supertest against a throwaway in-memory MongoDB) and 5 client tests (React Testing Library).

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Axios, Vite 6, plain CSS |
| Backend | Node.js 22+, Express 5, Mongoose 9, Zod 4 (validation), bcryptjs, jsonwebtoken, Helmet, express-rate-limit |
| Database | MongoDB Atlas (free M0 cluster) |
| Testing | Vitest, Supertest, mongodb-memory-server, React Testing Library |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages] --> AX["Axios client<br/>adds the JWT to each request"]
  end
  AX -- "/api/*" --> VP[Vite dev proxy]
  VP --> EX
  subgraph Server[Express API on port 5000]
    EX["app.js<br/>Helmet, CORS, JSON"] --> R1["/api/auth"]
    EX --> R2["/api/applications"]
    R1 --> V
    R2 --> A["requireAuth (JWT)"] --> V
    V["validate (Zod)"] --> M[Mongoose models]
    EX --> E[errorHandler]
  end
  M --> DB[(MongoDB Atlas)]
```

**How a request flows** (for example, changing an application's status):

1. `Applications` or `ApplicationEditor` calls `api.patch('/applications/:id', values)` (`client/src/api/client.js`), which adds `Authorization: Bearer <token>`.
2. In development, Vite forwards `/api/*` to Express on port 5000 (`client/vite.config.js`).
3. `requireAuth` (`server/src/middleware/auth.js`) checks the token and sets `req.userId`.
4. `validate(applicationUpdateSchema)` (`server/src/middleware/validate.js`) checks the body with Zod and puts the clean values on `req.valid.body`.
5. The route (`server/src/routes/applications.js`) loads the application **by id and user**, so another user's id gives a 404, then saves the changes.
6. Any error is turned into `{ error, details? }` with the right status code by `errorHandler` (`server/src/middleware/errors.js`), and the client shows it next to the field or at the top of the form.

### Project structure

```
internship-tracker/
├── package.json             # "npm run dev" starts the server and client together
├── server/
│   ├── src/
│   │   ├── index.js         # connects to MongoDB, then starts Express
│   │   ├── app.js           # builds the Express app (also used by the tests)
│   │   ├── config.js        # reads .env and refuses to start without required settings
│   │   ├── schemas.js       # Zod rules for every request body and query
│   │   ├── models/          # User and Application (Mongoose)
│   │   ├── middleware/      # requireAuth, validate, error handling
│   │   └── routes/          # /api/auth and /api/applications
│   ├── tests/               # API tests
│   └── .env.example
├── client/
│   ├── src/
│   │   ├── api/client.js    # Axios instance, token handling, error helpers
│   │   ├── auth/            # AuthContext: who is logged in
│   │   ├── components/      # Layout, ProtectedRoute, ApplicationForm, StatusBadge
│   │   ├── pages/           # Login/Sign up, Dashboard, Applications, Add/Edit
│   │   └── lib/format.js    # statuses and date helpers
│   └── vite.config.js       # dev server, /api proxy, test settings
└── docs/screenshots/
```

### Data model

**User:** `name`, `email` (unique, stored in lower case), `passwordHash` (never returned by the API), timestamps.

**Application:** `user` (owner), `company`, `role`, `location`, `status` (one of the six stages), `appliedOn`, `deadline`, `link`, `stipend`, `notes`, timestamps. Indexed on `user` and `user + createdAt` for fast per-user lists.

### API

All `/api/applications` routes need `Authorization: Bearer <token>`.

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account. Returns `{ token, user }`. |
| POST | `/api/auth/login` | Log in. Returns `{ token, user }`. |
| GET | `/api/auth/me` | The logged-in user. |
| GET | `/api/applications` | List with `q`, `status`, `sort` (`newest`, `oldest`, `deadline`, `company`), `page`, `limit`. Returns `{ items, total, page, pages }`. |
| GET | `/api/applications/stats` | `{ total, byStatus, upcoming }` for the dashboard. |
| GET | `/api/applications/export` | All of your applications as a CSV download (company, role, location, status, applied, deadline, stipend, link). |
| POST | `/api/applications` | Create. |
| GET | `/api/applications/:id` | Read one. |
| PATCH | `/api/applications/:id` | Update any fields. |
| DELETE | `/api/applications/:id` | Delete. |
| GET | `/api/health` | `{ status: "ok" }` |

Errors always look like `{ "error": "message", "details": [{ "field": "link", "message": "…" }] }`.

## Setup

### 1. Requirements

- [Node.js](https://nodejs.org) 22 or newer (`node -v`)
- A free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) cluster, with a database user and **Network Access** allowing your IP address

### 2. Install

```bash
git clone https://github.com/yan-12ai/internship-tracker.git
cd internship-tracker
npm run install:all
```

### 3. Configure

Copy `server/.env.example` to `server/.env` and fill it in:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/internship-tracker?retryWrites=true&w=majority
JWT_SECRET=<a long random string>
```

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`.env` is in `.gitignore`, so your database password is never committed.

### 4. Run

```bash
npm run dev
```

Open http://localhost:5173 and create an account. The API runs on http://localhost:5000.

### 5. Test

```bash
npm test
```

The API tests start a throwaway in-memory MongoDB (downloaded on the first run), so they never touch your Atlas data.

## Screenshots

| | |
|---|---|
| **Login** (wrong password) ![Login](docs/screenshots/01-login.png) | **Dashboard** ![Dashboard](docs/screenshots/02-dashboard.png) |
| **Applications**, sorted by nearest deadline ![Applications](docs/screenshots/03-applications.png) | **Search and filter** (Interview, "intern") ![Filtered](docs/screenshots/04-filtered.png) |
| **Validation** from the server, shown under the field ![Validation](docs/screenshots/05-validation.png) | |

The data in the screenshots is made-up sample data.

## AI-assisted development

> **TODO (Ayan): fill in this section yourself, in your own words, before submitting.** Describe 3–5 things you did with Code0 while building or understanding this project. For each, give what you asked, what Code0 did, and what you checked yourself. Be clear about which tools you used and for what.

### Activity 1: …

- **What I asked Code0:**
- **What it did:**
- **What I checked myself, and the result:**

### Activity 2: …

### Activity 3: …

### What I learned about working with AI tools

## Known limitations and next steps

- No password reset or email verification yet.
- The token is stored in `localStorage`. An httpOnly cookie would protect it better against XSS.
- No deployment yet. The client could go to Vercel or Netlify and the API to Render, with `VITE_API_URL` pointing at the API.
- Possible features: reminders before deadlines, CSV export, and a Kanban board view by status.

# Internship Tracker

Internship Tracker is a full-stack **MERN** app for organizing internship applications. Keep company and role details, track each application’s progress, and see upcoming deadlines in one place.

![Dashboard](docs/screenshots/02-dashboard.png)

## Features

- **Accounts:** Sign up, log in, and manage your own applications. Passwords are hashed with bcrypt, and authentication uses JSON Web Tokens.
- **Applications:** Add, edit, or delete entries with the company, role, location, status, application date, deadline, job link, stipend, and notes.
- **Six stages:** Move applications through Wishlist, Applied, Assessment, Interview, Offer, or Rejected. Each stage has its own colour.
- **Search, filter, and sort:** Find applications by company, role, or location; filter by status; and sort by date, deadline, or company. Results are paginated at 10 per page, and filters stay in the URL so you can refresh or bookmark a view.
- **CSV export:** Download all your applications as a CSV file. Values are escaped so spreadsheet apps don’t run them as formulas.
- **Dashboard:** See application totals, items in progress, interviews, offers, a breakdown by stage, and deadlines coming up in the next seven days.
- **Validation:** The form checks required fields as you fill it out. The server validates every field too and returns messages beside the relevant inputs.
- **Security:** Login and sign-up are rate-limited. Helmet sets security headers, CORS is restricted to the client, request bodies have a size limit, and login errors don’t reveal whether an email is registered.
- **Tests:** 14 API tests using Vitest and Supertest with an in-memory MongoDB, plus 5 client tests using React Testing Library.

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

**How a request works** (for example, when you change an application’s status):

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

Errors use a consistent format: `{ "error": "message", "details": [{ "field": "link", "message": "…" }] }`.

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

Visit http://localhost:5173 to create an account. The API is available at http://localhost:5000.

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

Screenshots use sample data.

## Known limitations and next steps

- No password reset or email verification yet.
- The token is stored in `localStorage`. An httpOnly cookie would protect it better against XSS.
- No deployment yet. The client could go to Vercel or Netlify and the API to Render, with `VITE_API_URL` pointing at the API.
- Possible features: deadline reminders and a Kanban board grouped by status.

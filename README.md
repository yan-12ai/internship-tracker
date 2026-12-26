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
- **Tests:** 19 API tests using Vitest and Supertest with an in-memory MongoDB, plus 9 client tests using React Testing Library.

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

## AI-assisted development

I built this project with AI assistance. AI tools helped me write much of the first version of the code. I then used the Code0 extension in VS Code, with Claude as its AI provider, to understand the codebase, plan changes and add a feature. For every answer, I opened the files and lines it pointed to and checked them against the actual code. Screenshots of each activity are in my submission folder.

### Activity 1: Tracing the login flow
- **What I asked Code0:** to explain how login works, from the login form in the browser to the check that protects `/api/applications`, naming each file and function in order.
- **What it did:** it searched the index, read 7 files and gave a 12-step trace: `AuthPage.jsx` → `AuthContext.jsx` (`login`) → `api/client.js` → `routes/auth.js` (`bcrypt.compare`, `signToken`) → the token in `localStorage` → the axios request interceptor → `middleware/auth.js` (`requireAuth`, `jwt.verify`) → queries filtered by `req.userId`.
- **What I checked myself, and the result:** I opened the files and lines it named, including `requireAuth` at `middleware/auth.js:13` and `applicationsRouter.use(requireAuth)` at `routes/applications.js:12`. All of them were correct. One small issue: in its answer, a nested list under step 6 was numbered 4–7 instead of being indented. That is a formatting bug in Code0's chat, not in the content.

### Activity 2: Impact analysis for a new status
- **What I asked Code0:** what I would need to change to add a "Withdrawn" status, on both the server and the client, including styles and tests.
- **What it did:** it listed every place with file and line. These included the second copy of `STATUSES` on the client (`lib/format.js:2`), which is easy to miss. They also included a logic bug the change would cause: the dashboard's "In progress" count (`Dashboard.jsx:33`) only subtracts Rejected and Offer, so Withdrawn would wrongly count as in progress. It also flagged the upcoming-deadlines filter (`routes/applications.js:74`), the badge colours, the tests and the README.
- **What I checked myself, and the result:** I opened `format.js:2`, `Dashboard.jsx:33` and `applications.js:74`, and each matched what it said. I did not make this change; the activity was about understanding the impact.

### Activity 3: Planning and building CSV export
- **What I asked Code0:** to add an "Export CSV" button and a `GET /api/applications/export` endpoint that only returns the logged-in user's applications, with tests, and to plan first and wait for my approval.
- **What it did:** it wrote a plan covering route order (before `/:id`), CSV escaping, protection against CSV formula injection, a UTF-8 marker so Excel shows `₹`, and tests. It also explained that a plain download link can't send the Bearer token, so the button has to fetch the file as a blob.
- **What I changed in the plan:** before approving, I pointed out that with `responseType: 'blob'`, an error from the server arrives as a Blob, so `errorMessage()` would only show "Something went wrong." Code0 updated the plan with a `parseBlobError()` helper and tests for it, and I approved it.
- **What I checked myself, and the result:** Code0 built it on a separate branch, and all tests passed (19 server, 9 client), as did the build. I read the diff, then tested it by hand with demo data: the file downloaded, opened correctly in Excel, kept commas inside cells, and showed a value typed as `=10000+5000` as plain text instead of running it. One thing I noticed: the file name uses the UTC date, so late at night in India it shows the previous day. Code0 had also mentioned this in its summary.

### Activity 4: Security review
- **What I asked Code0:** to review `routes/applications.js` and `middleware/auth.js` for any way one user could see or change another user's data, and for injection risks, with exact lines and no file changes.
- **What it did:** it brought in a separate Security Reviewer agent and read the files itself at the same time, then compared the two sets of findings. It found no way to reach another user's data: every query is filtered by `req.userId`, get/update/delete go through `findOwned` (id **and** user), and the server sets `user` itself so a client can't reassign an application. It also found no database or regex injection, and the CSV export already guards against formula injection. It listed five low-risk fixes. The main ones: the job link accepts `javascript:` and `data:` URLs (`schemas.js:21-23`), the application routes have no rate limit, tokens can't be revoked before they expire, and `page` has no upper limit.
- **What I checked myself, and the result:** I opened `applications.js:13`, `:48`, `:93`, `:114` and `:120`, and each one filters by the logged-in user as described. I also confirmed the link finding: the validator at `schemas.js:22` only checks that the value looks like a URL, so `javascript:alert(1)` passes. React 19 refuses to run `javascript:` links, so this can't be exploited today, but the check should still only allow http and https. I've noted these fixes as next steps.

### What I learned about working with AI tools
- Asking for file and line references makes an answer quick to check, and I checked every one.
- A plan is worth reviewing before approving. The blob error case was missing from the first plan, and it was much easier to fix there than after the code was written.
- Code0 was strongest at tracing code across files and finding every place a change touches. I still had to decide what was correct and test it myself.

## Known limitations and next steps

- No password reset or email verification yet.
- The token is stored in `localStorage`. An httpOnly cookie would protect it better against XSS.
- No deployment yet. The client could go to Vercel or Netlify and the API to Render, with `VITE_API_URL` pointing at the API.
- From the security review: only allow http/https job links, add a rate limit on the application routes, cap `page`, and make tokens revocable.
- Possible features: deadline reminders and a Kanban board grouped by status.

# DevTrack

[![CI](https://github.com/Abinayasuresh196/DevTrack/actions/workflows/ci.yml/badge.svg)](https://github.com/Abinayasuresh196/DevTrack/actions/workflows/ci.yml)

**Track Applications. Analyze Skills. Accelerate Careers.**

DevTrack is a MERN-stack (MongoDB, Express, React, Node.js) web application for students and early-career applicants. Each signed-in user gets a private place to record job and internship applications, follow their status through a pipeline, and see a dashboard of progress. An optional AI layer, which calls Google's Gemini API from the server, adds a resume-to-job match estimate, interview question practice, a live mock interview and a communication test. It was built as an internship assessment project.

Demo video: TODO (owner)

## Table of contents

- [Problem and user workflows](#problem-and-user-workflows)
- [Features and verification status](#features-and-verification-status)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Design decisions and trade-offs](#design-decisions-and-trade-offs)
- [API reference](#api-reference)
- [Setup and installation](#setup-and-installation)
- [How to run](#how-to-run)
- [Testing](#testing)
- [Security notes](#security-notes)
- [AI development experience - Code0](#ai-development-experience--code0)
- [Screenshots](#screenshots)
- [Known limitations](#known-limitations)
- [Future enhancements](#future-enhancements)

## Problem and user workflows

**Problem.** Students applying for internships and jobs usually track applications in scattered spreadsheets, notes and email. Deadlines and interview dates get missed, it is hard to see how many applications sit at each stage, and there is little structured help for preparing a resume or practising interviews.

**Main workflows.**

1. **Register or sign in.** Create an account with email and password, or sign in with Google. A session cookie keeps the user signed in across refreshes.
2. **Add and track applications.** Record company, role, dates, source, work mode and notes. Move an application through the status pipeline: Wishlist, Applied, Assessment, Interview, Selected, Rejected, Withdrawn. Search, filter by status and date, sort and paginate the list; edit or delete (deleting asks for confirmation).
3. **Read the dashboard.** See totals by status, a six-month trend, upcoming interviews and deadlines, and recent activity.
4. **Run an AI job match.** On an application's detail page, open "Analyze match", supply a resume as pasted text, a PDF or a PNG/JPEG/WebP image, and get an estimated match score, matched and missing skills and up to five suggestions. The job description defaults from the application.
5. **Prepare for interviews.** Generate technical, HR and scenario questions on the Interview prep page and practise one answer at a time for a score and feedback; run a live Mock interview (typed or spoken answers) that ends with a report; take the four-scenario Communication test.

## Features and verification status

Each feature carries one label:

- **automated tests**: covered by the `node:test` suite (`npm --prefix server test`).
- **browser-verified by owner**: exercised by hand in a real browser; the evidence is the record in [Testing](#testing).
- **unit-tested only, not browser-verified**: covered by automated tests with mocked network calls; never exercised in a browser.

Real Gemini calls depend on the owner's free-tier API key and are **NOT VERIFIED** in this documentation; no label below implies a real Gemini call was made.

**Authentication**

- Email and password registration and login, bcryptjs hashing, password rules (8+ characters with lower case, upper case and a digit, at most 72 bytes). Status: browser-verified by owner. The validators have no dedicated automated tests.
- Google sign-in with server-side ID-token verification and verified-email account linking. Status: automated tests, and browser-verified by owner (the existing record says the owner signed in with a real Google account).
- HttpOnly cookie session (`devtrack_token`, 24 hours), protected client routes, session restore through `GET /api/auth/me`, logout. Status: browser-verified by owner.

**Applications**

- User-scoped create, list, detail, partial update (including status) and delete; other users' records return 404. Status: automated tests and browser-verified by owner.
- Search by company or role (regex-escaped), status and date filters, whitelisted sort fields, pagination, filters kept in the URL. Status: automated tests and browser-verified by owner.
- Optimistic status change with rollback on failure. Status: browser-verified by owner, with a simulated offline failure only (see Known limitations).

**Dashboard**

- Status totals, six-month trend, upcoming interviews and deadlines, recent activity, computed on the server. Status: automated tests (shaping logic) and browser-verified by owner.

**AI features** (all need `GEMINI_API_KEY` and `GEMINI_MODEL`; without them the AI routes answer 503)

- AI Job Match from pasted text, PDF or image resume, with saved analyses. Status: unit-tested only, not browser-verified. Real Gemini call: NOT VERIFIED.
- Interview prep: question generation and single-answer evaluation. Status: unit-tested only, not browser-verified. Real Gemini call: NOT VERIFIED.
- Mock interview with optional voice input and read-aloud questions, and a final report with server-computed filler-word and pace metrics. Status: unit-tested only, not browser-verified (the endpoints are tested; the speech hook and the pages are not). Real Gemini call and microphone use: NOT VERIFIED.
- Communication test (quiz and evaluation). Status: unit-tested only, not browser-verified. Real Gemini call: NOT VERIFIED.
- Caching, per-user rate limiting (limit and window configurable by environment), output validation and clamping, contact-detail stripping on text inputs. Status: automated tests.

**UX and accessibility**

- Responsive layout, mobile navigation drawer with focus handling, visible focus rings, 44 px touch targets, text labels and tables for charts. Status: browser-verified by owner for the authentication, Applications and dashboard screens (see Testing). The AI pages are unit-tested only, not browser-verified (their endpoints are tested, the pages are not).
- Visual polish and CSS animations in `client/src/styles/motion.css`, switched off for users who prefer reduced motion. Status: unit-tested only, not browser-verified; in fact there are no tests for them beyond lint and build passing.

## Technology stack

| Area | Technology |
| --- | --- |
| Client | React 19, Vite, React Router, Axios, plain CSS with design tokens |
| Server | Node.js, Express 5, Mongoose 9, Zod 4 |
| Database | MongoDB (Atlas) |
| Authentication | bcryptjs password hashes, JWT in an HttpOnly cookie, `google-auth-library` for Google ID-token verification |
| Security middleware | Helmet, CORS with an exact origin, `express-rate-limit`, origin check on state-changing requests |
| AI | Google Gemini REST API (`generateContent`), called with Node's built-in `fetch`; no AI SDK |
| Tests | Node's built-in `node:test` with mocked `fetch` and stubbed models; ESLint for the client |
| CI | GitHub Actions: server tests, client lint and build on Node 22 |

## Architecture

### Overall architecture

```mermaid
flowchart LR
  Browser["Browser: React 19 app<br/>pages, components, AuthContext"]
  Axios["Axios client<br/>withCredentials"]
  Express["Express API<br/>Helmet, CORS, origin check"]
  Auth["requireAuth<br/>JWT cookie"]
  Val["Zod validators"]
  Ctl["Controllers"]
  Svc["Services"]
  Mongo[("MongoDB<br/>User, Application, AIAnalysis")]
  Gemini["Google Gemini API"]
  GSI["Google Identity Services"]

  Browser --> Axios --> Express --> Auth --> Val --> Ctl --> Svc --> Mongo
  Svc -- "AI services only" --> Gemini
  Browser -. "Google sign-in credential" .-> GSI
  Ctl -- "verify ID token" --> GSI
```

### Request flow

The browser calls the API through one Axios instance configured with `withCredentials`. Express applies Helmet, CORS (one exact origin) and cookie parsing, then rejects state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) that lack a trusted `Origin` header. Protected routers run `requireAuth`, which verifies the `devtrack_token` JWT and sets `request.userId`. Controllers validate the body or query with a strict Zod schema (400 with field errors on failure), then call a service. Services scope every read and write to `request.userId` before Mongoose touches MongoDB. A final error handler returns a generic 500 for unexpected errors and a safe, public message for AI errors.

### AI layer

All AI routes live under `/api/ai`, behind `requireAuth` and a rate limiter. Shared building blocks in `server/src/services/ai/`:

- **`geminiClient`**: sends the prompt (and an optional PDF or image as `inline_data`) to Gemini in JSON mode with the API key in the `x-goog-api-key` header. Model names come only from `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`. The fallback model is tried once, only if the primary answers 429, 500 or 503. Every failure becomes an `AIError` with a safe message; upstream response bodies are never read or echoed.
- **`jsonGuard`**: validates the parsed JSON with a Zod schema; unusable output is retried once, then becomes a 502.
- **`sanitize`**: removes control characters, emails and phone-like numbers from pasted text, collapses whitespace and truncates to the field limit.
- **`cache`**: in-memory map keyed by a SHA-256 of user id and input, with a one-hour lifetime and at most 100 entries (oldest evicted first). Used by job match and interview question generation.
- **`aiRateLimiter`**: per-user `express-rate-limit` (key `user:<id>`). The default is 30 requests per 15 minutes, set by `AI_RATE_LIMIT_MAX` and `AI_RATE_LIMIT_WINDOW_MINUTES`. The live interview and communication routes use their own fixed limit of 40 per window.
- **`AIAnalysis` model**: stores the user, analysis type, optional application, an input hash and the validated result. It does not store resumes, answers or PDFs.

```mermaid
sequenceDiagram
  participant C as Client
  participant R as Express routes
  participant A as requireAuth
  participant L as aiRateLimiter
  participant V as Zod validator
  participant S as AI service
  participant K as In-memory cache
  participant G as Gemini API
  participant D as MongoDB AIAnalysis

  C->>R: POST /api/ai/... with session cookie
  R->>A: verify JWT cookie
  A-->>C: 401 if missing or invalid
  A->>L: per-user limit check
  L-->>C: 429 if over the limit
  L->>V: validate body (strict)
  V-->>C: 400 with field errors
  V->>S: validated input
  S->>S: sanitize text, build delimited prompt
  S->>K: look up hash of user and input
  K-->>S: cached result on a hit
  S->>G: generateContent on the primary model
  G-->>S: on 429, 500 or 503 retry once on the fallback model
  S->>S: parse JSON, validate with Zod, clamp, retry once if unusable
  S->>D: save result and input hash only
  S-->>C: 200 with result (502 or 503 on AI failure)
```

The cache step applies to job match and interview question generation only; the other AI routes call Gemini every time.

### Project folders

```text
client/
  src/components/       applications/, common/, interview/, layout/
  src/context/          Authentication/session state
  src/hooks/            Debounce and speech (Web Speech API) hooks
  src/pages/            Login, Register, Dashboard, Applications, ApplicationDetail,
                        ApplicationFormPage, InterviewPrep, MockInterview,
                        CommunicationTest, NotFound
  src/routes/           ProtectedRoute and PublicOnlyRoute guards
  src/services/         Shared Axios client; auth, application and AI requests
  src/styles/           theme.css (tokens), applications.css, interview.css, motion.css
  src/utils/            Client validation, skill helpers, API error normalization
server/
  src/config/           MongoDB connection
  src/controllers/      auth, application, ai, interview, mockInterview handlers
  src/middleware/       authMiddleware, aiRateLimiter, aiBodyParser
  src/models/           User, Application, AIAnalysis
  src/routes/           authRoutes, applicationRoutes, aiRoutes
  src/services/         applicationService, googleSignIn
  src/services/ai/      geminiClient, jsonGuard, sanitize, cache, errors,
                        jobMatchService, interviewService, mockInterviewService
  src/validators/       Zod schemas for auth, applications, AI, interview, mock interview
  test/                 Database-independent node:test suites
  scripts/              Local application workflow smoke test
.github/workflows/      ci.yml
docs/screenshots/       Screenshots referenced below
```

### Database

- **User:** name, unique lower-cased email, bcrypt password hash (absent for Google-only accounts, not selected by default), optional unique Google subject, creation time.
- **Application:** user reference; company name, job role, job description, company website, source, location, work mode, salary, applied date, deadline, interview date, status, notes; Mongoose timestamps.
- **AIAnalysis:** user, type (`job-match`, `interview-questions`, `interview-evaluation`, `interview-live-report`, `communication-evaluation`), optional application, input hash, result; timestamps.

Indexes: Application `{ user: 1, status: 1, appliedDate: -1 }` and `{ user: 1, createdAt: -1 }`; AIAnalysis `{ user: 1, application: 1, createdAt: -1 }`. Monthly dashboard counts use `appliedDate` (falling back to `createdAt`) and are bucketed in UTC for the current month and the five before it.

## Design decisions and trade-offs

| Decision | Why | Trade-off |
| --- | --- | --- |
| Session JWT in an HttpOnly cookie, not `localStorage` | Client JavaScript cannot read the token, which limits what an XSS bug can steal | Cross-origin calls need credentialed CORS with one exact origin, and state-changing requests are checked for a trusted `Origin`; production needs `Secure` and `SameSite=None`, which the code sets when `NODE_ENV=production` but which is not verified |
| User-scoped queries; another user's record is 404 | Reads, updates and deletes filter by record id and user id, so a record's existence is not revealed | Cannot tell "missing" from "not yours" when debugging |
| Strict Zod validation at the boundary | Unknown fields are rejected; ids, enums, dates, URL schemes and sizes are checked before any logic runs | More schema code to maintain; the client mirrors some rules by hand |
| Whitelisted sort fields and escaped regex search | Input cannot become a query operator or an arbitrary sort key | Search is a case-insensitive substring match, not full-text search |
| In-memory rate limiters and AI cache | No extra infrastructure; easy to reason about | State resets on restart and is not shared between instances; a managed store such as Redis would be needed to scale |
| Gemini models and timeout only from the environment, one fallback | No model name is hard-coded; one fallback covers a busy primary without retry storms | A wrong model name only shows up as a 502 at call time; behaviour differs between models |
| PDF and image sent to Gemini as inline data | No parsing or OCR dependency; Gemini reads the file itself | The file leaves the server and email/phone stripping does not apply to it; scanned or low-quality files may score poorly |
| AI output validated with Zod and clamped | Model output is untrusted: scores are clamped, lists and strings capped, bad JSON retried once | Output that fails twice becomes a 502 instead of a partial answer |
| Raw resumes, answers, PDFs and transcripts are never stored | Less sensitive data at rest; only an input hash and the validated result are saved | Users cannot re-open their original input from history |
| Free-tier latency handling | Configurable timeout (`GEMINI_TIMEOUT_MS`, default 15000 ms, capped at 120000), a fallback model, a quota-specific 429 message, an hour-long cache for repeat requests, and a per-user rate limit | A slow request still fails with 502 after the timeout and the user must retry |
| Plain CSS with design tokens | Fewer dependencies and full control over focus, contrast and touch targets | Component styles are written by hand |
| Filters in the URL; optimistic status updates; server-side dashboard aggregation | Refresh and Back restore the view; the list feels fast; numbers match the list | Optimistic updates briefly show state the server has not confirmed; the dashboard needs one extra request |

## API reference

Base URL (local): `http://localhost:5000/api`. "Auth" means the `devtrack_token` HttpOnly cookie is required (401 otherwise). `POST`, `PATCH` and `DELETE` requests must carry an `Origin` header matching `CORS_ORIGIN` (403 otherwise). Validation failures return 400 with a `message` and an `errors` list of `{ field, message }`. Request bodies are strict: unknown fields are rejected.

### Service and authentication

| Method | Path | Auth | Purpose and key validation or limits |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Service health: `{ status: "ok", service: "DevTrack API" }`. |
| `POST` | `/auth/register` | No | Body `name` (1-100), `email`, `password` (8+ characters with lower case, upper case and a digit; max 72 bytes). 201 on success, 409 if the email exists. Limit: 10 per 15 minutes per client IP. |
| `POST` | `/auth/login` | No | Body `email`, `password`. Sets the session cookie. Limit: 5 per 15 minutes per client IP, shared with `/auth/google`. |
| `POST` | `/auth/google` | No | Body `credential` (Google ID token, max 4096). Verifies signature, audience, issuer and verified email, then sets the same cookie. 503 if `GOOGLE_CLIENT_ID` is not set. Shares the login limit. |
| `GET` | `/auth/me` | Yes | Returns the current user. |
| `POST` | `/auth/logout` | No | Clears the session cookie. |

### Applications

| Method | Path | Auth | Purpose and key validation or limits |
| --- | --- | --- | --- |
| `POST` | `/applications` | Yes | Create. Required `companyName` (max 120), `jobRole` (max 120), `appliedDate`; optional `jobDescription` (max 10000), `companyWebsite` (http or https), `source`, `location`, `workMode` (`Remote`, `Hybrid`, `On-site`), `salary`, `deadline`, `interviewDate`, `status`, `notes` (max 5000). Deadline cannot precede the applied date. 201 on success. |
| `GET` | `/applications` | Yes | List the user's applications. Query `q` (max 200), `status`, `from`, `to`, `sort` (`appliedDate`, `createdAt`, `companyName`, `deadline`), `order` (`asc`, `desc`), `page`, `limit` (1-50). Returns `data` and pagination metadata. |
| `GET` | `/applications/stats` | Yes | Dashboard totals, status counts, six-month trend, upcoming interviews and deadlines, recent activity. |
| `GET` | `/applications/:id` | Yes | One owned application. Malformed id: 400; missing or not yours: 404. |
| `PATCH` | `/applications/:id` | Yes | Partial update of the same fields, including `status`. |
| `DELETE` | `/applications/:id` | Yes | Delete an owned application. |

### AI

All AI routes need authentication and return 429 when the per-user limit is exceeded. Routes marked "AI limit" share the configurable limit (default 30 per 15 minutes, set by `AI_RATE_LIMIT_MAX` and `AI_RATE_LIMIT_WINDOW_MINUTES`); routes marked "live limit" share a fixed 40 requests per window per user (the window length follows `AI_RATE_LIMIT_WINDOW_MINUTES`). Other AI errors: 502 (upstream failure, timeout, or unusable output after one retry), 503 (AI not configured), 429 (also used for Gemini quota).

| Method | Path | Auth | Purpose and key validation or limits |
| --- | --- | --- | --- |
| `POST` | `/ai/job-match` | Yes | Exactly one of `resumeText` (max 6000), `resumePdfBase64` (PDF up to 2 MB decoded, `%PDF-` signature checked) or `resumeImageBase64` with `resumeImageMimeType` (PNG, JPEG or WebP up to 2 MB, magic bytes checked). `jobDescription` (max 6000) is required unless `applicationId` points at an owned application that has one (404 if not owned). Returns `matchScore` (0-100), `summary`, `matchedSkills`, `missingSkills`, up to 5 `suggestions`, and a `cached` flag; saved per user. Body limit 3 MB on this route only. AI limit. |
| `GET` | `/ai/analyses` | Yes | The user's saved analyses, newest first, at most 10. Optional `applicationId` and `type` (`job-match` by default, `interview-questions`, `interview-evaluation`, `interview-live-report`, `communication-evaluation`). |
| `POST` | `/ai/interview/questions` | Yes | `jobRole` (2-100), `skills` (max 20, each 1-50), `experienceLevel` (`Fresher`, `Junior`, `Mid`), optional `jobDescription` (max 6000) and owned `applicationId`. Returns `technical`, `hr` and `scenario`, each 3 to 5 `{ question, suggestedAnswer }`, plus `cached`. AI limit. |
| `POST` | `/ai/interview/evaluate` | Yes | `question` (1-300), `answer` (1-4000), `jobRole`. Returns `score` (integer 1-10), `strengths`, `improvements` (max 5 each) and `suggestedAnswer`. Saved with an input hash only; not cached. AI limit. |
| `POST` | `/ai/interview/live/next` | Yes | Stateless interviewer turn. Setup (`jobRole`, `experienceLevel`, `skills`, optional `jobDescription`, `totalQuestions` 3-8) plus `history` of alternating `interviewer` and `candidate` turns (answers max 2000, optional `durationSec`). Returns `{ done, questionNumber, message, kind }`; `done: true` makes no AI call. Nothing stored. Live limit. |
| `POST` | `/ai/interview/live/report` | Yes | Same body; history must end with a candidate answer. Returns overall, technical and communication scores (1-10), summary, clarity and structure feedback, strengths, improvements, per-answer feedback and `metrics` (filler words, words per minute) computed on the server. Saved as a report plus hash, without the transcript. Live limit. |
| `POST` | `/ai/communication/quiz` | Yes | `jobRole`, `experienceLevel`. Returns 3 to 5 scenarios `{ kind, prompt, tips }`. Not stored or cached. Live limit. |
| `POST` | `/ai/communication/evaluate` | Yes | `prompt` (max 500), `response` (max 2000), `jobRole`. Returns `score` (1-10), `clarity`, `tone`, `grammar`, `strengths`, `improvements`, `improvedVersion`. Saved with a hash and result only. Live limit. |

Any other path returns 404 with `Not Found - <path>`.

## Setup and installation

### Prerequisites

- Node.js 20.19 or newer and npm. CI uses Node 22; the commands in this README were last run locally on Node 20.19.4.
- A MongoDB database (Atlas or local) and its connection string.
- Optional: a Google Cloud OAuth 2.0 Web client ID for Google sign-in (password sign-in works without it).
- Optional: a Gemini API key for the AI features (without it the AI routes return 503; the rest of the app works).

### Install

```powershell
git clone https://github.com/Abinayasuresh196/DevTrack.git
cd DevTrack
npm --prefix server install
npm --prefix client install
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Edit the two local `.env` files on your machine only. Never commit or share their contents. Only variable names are listed here; set the values in your own files.

### Environment variables

**Server (`server/.env`)**

| Name | Purpose |
| --- | --- |
| `PORT` | API port; the server uses 5000 when unset. |
| `MONGODB_URI` | MongoDB connection string. |
| `JWT_SECRET` | Signing secret for the session JWT; must be at least 32 characters. |
| `CORS_ORIGIN` | The exact client origin (normally `http://localhost:5173`). Used for CORS and the `Origin` check. |
| `CLIENT_URL` | The client origin; the smoke script uses it as its `Origin`. Keep it the same as `CORS_ORIGIN`. |
| `NODE_ENV` | `development` or `production`. `production` makes the session cookie `Secure` with `SameSite=None`; `development` logs sanitized error details. |
| `GOOGLE_CLIENT_ID` | Google OAuth Web client ID, used for the ID-token audience check. |
| `GEMINI_API_KEY` | Gemini API key, read only on the server. New Google AI Studio keys start with `AQ.`; the server sends the key as-is in the `x-goog-api-key` header. |
| `GEMINI_MODEL` | Primary Gemini model name. |
| `GEMINI_FALLBACK_MODEL` | Model tried once if the primary answers 429, 500 or 503. |
| `GEMINI_TIMEOUT_MS` | Per-request timeout; defaults to 15000, values below 1000 are ignored and values above 120000 are capped. |
| `AI_RATE_LIMIT_MAX` | AI requests per user per window; defaults to 30. |
| `AI_RATE_LIMIT_WINDOW_MINUTES` | Window length in minutes; defaults to 15. |

For both rate-limit variables, a value that is not a positive whole number falls back to the default.

**Client (`client/.env`)**

| Name | Purpose |
| --- | --- |
| `VITE_API_URL` | API base URL, normally `http://localhost:5000/api`. |
| `VITE_GOOGLE_CLIENT_ID` | The same OAuth Web client ID as `GOOGLE_CLIENT_ID` (public, not a secret). Never put secrets in `VITE_*` variables. |

**MongoDB.** In Atlas, create a project and cluster and a database user with a strong password, allow your machine's IP in Network Access, then choose Connect, Drivers and copy the connection string into `MONGODB_URI`. Do not paste it into source code, issues or screenshots.

**Google sign-in.** In Google Cloud Console, configure the OAuth consent screen and create a Web application OAuth client. Add your exact client origin (for example `http://localhost:5173`) under Authorized JavaScript origins, put the client ID in `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`, and restart both processes. No Google client secret is needed, because the server verifies the ID token itself.

**Gemini key.** Create a key in Google AI Studio, put it in `GEMINI_API_KEY`, and set `GEMINI_MODEL` (and optionally `GEMINI_FALLBACK_MODEL`) to model names available to that key. No model name is hard-coded in the server.

## How to run

Use two PowerShell terminals at the repository root. The server listens on port 5000 and the client on port 5173. `CORS_ORIGIN` and `CLIENT_URL` must equal the client origin exactly (`http://localhost:5173`), or browser requests and state-changing calls will be rejected.

```powershell
# Terminal 1: API (http://localhost:5000, health check at /api/health)
npm --prefix server run dev

# Terminal 2: client (open http://localhost:5173)
npm --prefix client run dev
```

Other commands:

```powershell
npm --prefix server test                      # server test suite (no database or network needed)
npm --prefix client run lint                  # ESLint
npm --prefix client run build                 # production build into client/dist
npm --prefix server start                     # run the API without nodemon
node server/scripts/smoke-applications.mjs    # API smoke test against a running server and database
```

The smoke script targets `http://localhost:5000/api` by default (override with `API_BASE_URL`; the origin it sends comes from `CLIENT_URL`). It creates two throwaway users, exercises application CRUD, search, filters, pagination, stats and cross-user 404 isolation, deletes the applications it created and prints the generated emails so you can remove the test accounts. Do not point it at production data.

## Testing

### Results of this documentation pass

Run in this pass, on Node 20.19.4 (Windows):

- `npm --prefix server test`: **102 tests, 102 passed, 0 failed, 0 skipped**.
- `npm --prefix client run lint`: **passed** (no errors or warnings).
- `npm --prefix client run build`: **passed** (JavaScript 403.43 kB / 124.38 kB gzip, CSS 36.94 kB / 7.17 kB gzip).
- CI (`.github/workflows/ci.yml`, Node 22): the workflow file is in the repository, but a GitHub Actions run was **not observed** in this pass. NOT VERIFIED.
- `node server/scripts/smoke-applications.mjs` needs a running server and MongoDB; **not run** in this pass. NOT VERIFIED.

### What the automated tests cover

The 102 tests (server only) use Node's built-in runner, stub the Mongoose models and mock `fetch`; they need neither MongoDB nor network access. There are no client tests.

- **Applications (16 tests in `application.test.js`, 1 in `applicationOwnership.test.js`):** create and patch validators (strict, bad URL or status, deadline before applied date), ObjectId validation, list validator, regex escaping, sort builder, pagination, user scoping on every query, ownership filters, seven statuses, dashboard shaping and zero state, six-month range, another user's record returned as not found.
- **Google sign-in (13 tests in `googleSignIn.test.js`):** unverified email, wrong issuer, missing subject, profile normalisation, new Google-only account, linking by verified email, relink refusal, failed verification mapped to 401, session cookie attributes.
- **AI Job Match and shared AI layer (39 tests in `aiJobMatch.test.js`):** Gemini client (key in a header, primary-to-fallback once, timeout, 429 and 500 handling, upstream auth error without the key), JSON guard retry, schema failure and score clamping, sanitizer, prompt delimiting, validation before any AI call, missing key 503, 401 for unauthenticated calls, ownership 404, job description defaulting, cache hit and eviction, rate limit config and 429, PDF and image handling (validation, size limits, inline data, hashing, no raw base64 in logs or saved documents, body-parser limit).
- **Interview prep (20 tests in `aiInterview.test.js`):** question generation and evaluation, validation, output limits, 503, 502, 429 and 401 paths, timeout through `GEMINI_TIMEOUT_MS`, the rate limiter on the interview routes.
- **Mock interview and communication test (13 tests in `aiMock.test.js`):** live turns, injection text staying inside delimiters, a finished interview makes no AI call, invalid requests never reach the AI, report validation and server-computed metrics, quiz and evaluation, 503, 401 on every route, limiter registration.

### Browser verification record (carried over from earlier passes)

This record was written in earlier passes and was not repeated in this documentation pass. It covers authentication, Applications and the dashboard only (Chrome driven through the DevTools protocol; one throwaway account, 14 sample applications, one UI login).

- **Applications:** empty state; required-field, invalid-URL and server-side length errors on the matching field; create, edit with persistence after a hard refresh; detail view; quick status change; delete confirmation dialog (focus moves in, `Esc` cancels and returns focus, confirm deletes and updates the count).
- **Search, filters, sort, pagination:** debounced search including `(`, `[`, `.*`, `\`, `$`, `^`, `|` treated as literal text; status and date-range filters and combinations; all four sort fields in both directions; 14 records over two pages; page resets when filters change; query parameters survive a hard refresh and Back.
- **Dashboard:** every number matched values computed independently from the API data; an empty account shows zeros and empty states; charts have text labels and accessible tables.
- **Auth regression:** protected routes redirect without a flash of protected content; refresh keeps the session; logout then Back does not reveal protected pages.
- **Accessibility and responsive:** mobile drawer focus handling; keyboard-only add, status change and delete; visible focus ring; no horizontal overflow at 360, 390, 768, 1024, 1280 and 1536 px; main touch targets at least 44 px at 390 px.
- **Console:** no React warnings or uncaught exceptions; remaining messages were expected (logged-out 401 from `/api/auth/me`, deliberate validation tests, a simulated offline failure, Vite development messages, third-party Google Identity Services messages).

Defects found and fixed in those passes:

- Server-side validation errors for Source, Location, Salary, Interview date, descriptions and notes were not shown next to their fields.
- After deleting with the keyboard, focus was lost to the page body; it now moves to the page heading.
- Requesting a page past the last page showed an empty page with no controls; it now falls back to the last page.
- The search and date filter inputs had no visible keyboard focus ring.
- The application row title link was 24 px tall on mobile; it is now 44 px.
- The status chart's screen-reader summary omitted the Wishlist and Withdrawn statuses.
- The top bar said "Dashboard" on application pages, the filter card had no padding, and the sign-in side panel still said application tracking was "coming soon".

### What is NOT covered

- **No browser or end-to-end tests** for the AI Job Match panel, Interview prep, Mock interview, Communication test, the speech hook, microphone use, or the CSS animations. These are unit-tested only, not browser-verified.
- **No real Gemini call** was made by the tests or in this pass; every AI test mocks `fetch`. NOT VERIFIED. Whether a given key, model name, quota and latency work depends on the owner's free-tier account.
- **No real MongoDB** is used by the AI route tests (models are stubbed); the smoke script is the only MongoDB-backed check, and it was not run in this pass.
- The status-change failure was simulated with the browser's offline mode; the real server was not stopped.
- Production deployment behaviour, including `Secure` and `SameSite=None` cookies, has not been tested.

### AI Job Match: PDF and image resume

The "Analyze match" panel has a **Resume source** choice: paste text, or upload a PDF, PNG, JPEG or WebP file.

- **How it works:** the browser reads the file with `FileReader` and sends it as base64 (`resumePdfBase64`, or `resumeImageBase64` with `resumeImageMimeType`) on the existing `POST /ai/job-match`. Exactly one source is allowed. The server forwards it to Gemini as an `inline_data` part before the text prompt; Gemini reads the file itself, so no parser, OCR or upload library is added.
- **Limits:** up to 2 MB decoded, enforced in the browser and on the server (valid base64, decoded size, `%PDF-` signature for PDFs, magic bytes matching the declared type for images; otherwise 400). Only `POST /ai/job-match` accepts the larger 3 MB JSON body, and only for signed-in users; other routes keep the default limit. Scanned or image-only PDFs and photos with small or blurry text may give poor results.
- **Storage:** the file and its base64 are never saved or logged. The cache key and stored `inputHash` are SHA-256 hashes of the user id, file bytes, job description and application id.
- **Privacy trade-off:** email and phone stripping applies to pasted text only. A PDF or image is sent to Google's Gemini API as is, so its contact details are not removed. On the free tier Google may use prompts to improve its products; do not upload real personal data while testing.
- **Errors:** a wrong type, bad base64 or oversized file gives 400. If Gemini cannot read the file or returns unusable output, the 502 path is used.

## Security notes

- **Authentication:** bcryptjs password hashes; JWT (24-hour expiry) in the `devtrack_token` HttpOnly cookie, `Secure` and `SameSite=None` only when `NODE_ENV=production`, otherwise `SameSite=Lax`. `JWT_SECRET` must be at least 32 characters. Google ID tokens are verified on the server (signature, audience, issuer, verified email).
- **Access control:** application and AI reads and writes include the authenticated user id; another user's record is reported as not found. The saved-analyses list and the cache are scoped by user.
- **Validation:** strict Zod schemas on every body and query, regex-escaped search, allow-listed sort fields, base64 and magic-byte checks for uploaded files.
- **Rate limits:** registration 10 per 15 minutes and login or Google sign-in 5 per 15 minutes (per client IP); AI routes per signed-in user (default 30 per 15 minutes, configurable; 40 for the live and communication routes). All limiters are in-memory.
- **HTTP hardening:** Helmet, CORS limited to one origin, `Origin` check on state-changing requests, error responses without stack traces, and a sanitizer that redacts secrets from development error logs.
- **Secrets:** `.env` files stay local and untracked; `.env.example` holds names and placeholders only. The Gemini key is read only on the server and sent in a header, never in a URL; upstream error bodies are never echoed. Never put secrets in `VITE_*` variables or screenshots.
- **AI data handling:** MongoDB stores, for AI features, a hash of the input and the validated result (match score and skills, generated questions, scores and feedback). Raw resumes, PDFs, images, typed or spoken answers and interview transcripts are not stored; an application's job description is stored only as part of the user's own Application record. Pasted text is stripped of emails and phone numbers before sending, but PDFs and images are not. All AI input is sent to Google's Gemini API, and on the free tier Google may use prompts to improve its products, so do not enter real personal data while testing. In Chrome, voice input is processed by Google's speech service; DevTrack itself never records or stores audio.

## AI development experience – Code0

I used Code0 inside VS Code for the following tasks. The verification and results below describe what I inspected and tested myself.

### Activity 1: Authentication foundation and protected routes
- **Task given to Code0:** Build the React auth flow for login, registration, session restoration through `/api/auth/me`, and protected routes using the Express cookie-auth API without storing tokens in browser storage.
- **What Code0 helped with:** Implemented `AuthContext`, route guards, an Axios client with normalized errors, and form validation aligned with the backend Zod rules.
- **What I independently inspected/verified:** Read `AuthContext.jsx` and the Axios interceptor; checked in DevTools that `devtrack_token` is HttpOnly and that no token is stored in `localStorage` or `sessionStorage`; confirmed refresh preserves the session.
- **Testing performed:** `npm --prefix client run lint`, `npm --prefix client run build`, and manual login, refresh, logout, and Back checks in Chrome.
- **Actual result:** The cookie-backed auth flow and protected routes work; lint and build pass, and Back does not reveal protected pages after logout.

### Activity 2: Mobile drawer focus bug
- **Task given to Code0:** Fix the mobile navigation drawer so opening it moves focus from the hamburger button to “Close navigation” while keeping the page scroll locked.
- **What Code0 helped with:** Traced the focus behavior and updated the drawer to move focus on open, trap Tab and Shift+Tab, and return focus to the trigger on close.
- **What I independently inspected/verified:** Reproduced focus staying on the hamburger before the fix, reviewed the `DashboardLayout.jsx` change, and tested the drawer at 390px.
- **Testing performed:** In Chrome at 390px, checked initial focus, Tab/Shift+Tab containment, Escape and backdrop close, focus return, and the Applications navigation link.
- **Actual result:** Focus moves to the close button on open; focus containment, close behavior, return focus, and navigation passed.

### Activity 3: Google sign-in with verified-email linking
- **Task given to Code0:** Add `POST /api/auth/google` to verify Google ID-token signature, audience, issuer, and `email_verified`, then issue the existing HttpOnly session cookie.
- **What Code0 helped with:** Implemented server verification and account linking, the client sign-in button, and `node:test` coverage.
- **What I independently inspected/verified:** Read the token-verification and account-linking logic, checked why verified email is required before linking, and signed in with my Google account.
- **Testing performed:** `npm --prefix server test` (30 tests), plus manual Google sign-in, refresh, and logout.
- **Actual result:** Google sign-in works locally. The first attempt returned 503 because an older backend process was still running without the updated environment configuration; restarting the backend resolved it.

### Activity 4: Debugging a false “Unauthorized” notice
- **Task given to Code0:** Find the source of an “Unauthorized” notice appearing at the bottom-left of the dashboard after login.
- **What Code0 helped with:** Searched the client source and probed the live DOM, including shadow roots, to identify the notice’s source.
- **What I independently inspected/verified:** Confirmed the notice belonged to Vite’s development DevTools dock rather than the application, checked the production build, and chose to disable the dock in development.
- **Testing performed:** Headless Chrome DOM probe and production build inspection.
- **Actual result:** The notice was the dev dock displaying the expected logged-out 401 response; disabling the dock in development removed the misleading notice.

### Activity 5: Applications module, dashboard statistics, and tests
- **Task given to Code0:** Build a user-scoped Applications API with CRUD, search, filters, sorting, and pagination; a statistics endpoint; the React UI; tests; and a smoke script.
- **What Code0 helped with:** Implemented the Mongoose model and indexes, Zod validators, services, controllers, React pages and components, 30 `node:test` tests, and the smoke script.
- **What I independently inspected/verified:** Reviewed user scoping in the service layer, confirmed another user’s application ID returns 404, inspected the statistics aggregation, and ran the test suite.
- **Testing performed:** `npm --prefix server test` (30 passed), the API smoke script, and browser checks for CRUD, search, filters, sorting, pagination, and dashboard statistics.
- **Actual result:** The tests and verified browser flows passed after fixes for server validation messages, focus after delete, past-end pagination, missing focus rings, and undersized touch targets.

### Activity 7: Resume PDF support for AI Job Match (draft, to be verified by the owner)
- **Task given to Code0:** Let AI Job Match take a resume PDF as an alternative to pasted text, without new dependencies, with a 2 MB limit, server validation and no PDF storage.
- **What Code0 helped with:** `resumePdfBase64` validation (base64, size, `%PDF-` signature), a route-only 3 MB body parser, the Gemini `inline_data` request, PDF-byte hashing, the "Resume source" UI, and mocked-`fetch` tests.
- **What I independently inspected/verified:** _To be verified by the owner._
- **Testing performed:** _To be verified by the owner_ (automated tests mock `fetch`; no real Gemini call or browser run has been done for this entry).
- **Actual result:** _To be verified by the owner._

### Activity 9: Mock interview, voice mode and communication test (draft, to be verified by the owner)
- **Task given to Code0:** Add a live mock interview with follow-up questions, optional voice input and spoken questions, a final report with communication metrics, and a separate communication test.
- **What Code0 helped with:** Four endpoints (`/ai/interview/live/next`, `/ai/interview/live/report`, `/ai/communication/quiz`, `/ai/communication/evaluate`) on the shared AI layer, server-side filler-word and pace metrics, a Web Speech API hook, the Mock interview and Communication test pages, and mocked-`fetch` tests.
- **What I independently inspected/verified:** _To be verified by the owner._
- **Testing performed:** _To be verified by the owner_ (automated tests mock `fetch`; no real Gemini call, microphone or browser run has been done for this entry).
- **Actual result:** _To be verified by the owner._

### Activity 8: AI Interview Preparation and answer evaluation (draft, to be verified by the owner)
- **Task given to Code0:** Add interview question generation and answer evaluation on top of the existing AI layer, with validation, caching, rate limiting, ownership checks, a new protected page and tests.
- **What Code0 helped with:** Two endpoints (`/ai/interview/questions`, `/ai/interview/evaluate`), Zod validators for requests and model output, the shared Gemini client, guard, sanitizer, cache, limiter and `AIAnalysis` model reused, the Interview prep page with expandable suggested answers and a practice box, and mocked-`fetch` tests.
- **What I independently inspected/verified:** _To be verified by the owner._
- **Testing performed:** _To be verified by the owner_ (the automated tests mock `fetch`; no real Gemini call or browser run has been done for this entry).
- **Actual result:** _To be verified by the owner._

### Activity 6: AI Job Match (draft, to be verified by the owner)
- **Task given to Code0:** Add an "Analyze match" feature that sends pasted resume and job text to Gemini from the server and returns a score, skill gaps and suggestions, with validation, caching, rate limiting and tests.
- **What Code0 helped with:** Gemini REST client with fallback model, Zod validation of model output with one retry, input sanitizing, in-memory cache and per-user rate limiter, `AIAnalysis` model and routes, the React panel, and mocked-`fetch` tests.
- **What I independently inspected/verified:** _To be verified by the owner._
- **Testing performed:** _To be verified by the owner_ (the automated tests mock `fetch`; no real Gemini call or browser run has been done for this entry).
- **Actual result:** _To be verified by the owner._

<!-- OWNER CHECKLIST (delete this comment before submission)

The assessment asks for 3 to 5 documented Code0 activities. This README lists nine. Keep only the
activities you actually did with Code0 and can explain in an interview; delete the rest. Do not
remove the "draft" markers until you have confirmed every item below yourself.

Activity 1 (Authentication foundation and protected routes)
  - You read AuthContext.jsx and the Axios interceptor.
  - In DevTools, devtrack_token is HttpOnly and nothing is stored in localStorage or sessionStorage.
  - Refresh keeps the session; logout then Back does not show protected pages.
  - lint and build pass (this pass: both passed).

Activity 2 (Mobile drawer focus bug)
  - You reproduced focus staying on the hamburger button before the fix.
  - You reviewed the DashboardLayout.jsx change.
  - At 390 px: focus moves to Close navigation, Tab and Shift+Tab stay inside, Escape and backdrop
    close it, focus returns to the trigger, the Applications link works.

Activity 3 (Google sign-in)
  - You read the token verification and account-linking logic and can explain why verified email
    is required before linking.
  - You signed in with your own Google account, then refreshed and logged out.
  - The "(30 tests)" figure in the Testing line of this activity is out of date: the suite now has
    102 tests. Decide whether to update the wording (this pass did not edit it, by instruction).
  - The 503 on the first attempt was an old backend process without the new environment; confirm.

Activity 4 (False "Unauthorized" notice)
  - The notice came from Vite's development DevTools dock, not the app; you checked the production
    build and disabled the dock (client/vite.config.js has devtools disabled).

Activity 5 (Applications module, dashboard statistics, tests)
  - "30 node:test tests" and "30 passed" are out of date (102 now); update or reword.
  - You reviewed user scoping in the service layer, confirmed another user's id returns 404 and
    inspected the stats aggregation.
  - You ran the smoke script (this pass did not run it; it needs a server and MongoDB).
  - You verified the listed browser flows and the five fixes in a real browser.

Activity 6 (AI Job Match), Activity 7 (PDF support), Activity 8 (Interview prep),
Activity 9 (Mock interview, voice and communication test)
  - All four are still drafts: the "What I independently inspected/verified", "Testing performed"
    and "Actual result" fields are empty. Fill them from your own checks, or delete the activity.
  - Real Gemini call with your own key: NOT VERIFIED anywhere in this repository. Run one for each
    feature you keep and record the actual outcome (including failures and latency).
  - Browser check of each page you keep (Analyze match panel, Interview prep, Mock interview with
    and without a microphone, Communication test) is NOT DONE.
  - Activity 7 claims: 2 MB limit, route-only 3 MB parser, no PDF storage, no new dependencies.
    The code matches these claims (also images, PNG/JPEG/WebP, which the activity text omits).
  - Activity numbering and order (7, 9, 8, 6) is kept as originally written; consider renumbering
    in the order you did the work.

General
  - Be able to explain every component: auth flow, cookie settings, Zod schemas, the ownership
    filter, the AI layer (client, guard, sanitizer, cache, limiter), and the tests.
  - The CI badge only works once ci.yml has run on GitHub for the main branch.
-->

## Screenshots

Captured from the running application (Chrome, 1280 px wide; 390 px for the drawer). These cover sign-in, Applications and the dashboard; there are no screenshots of the AI pages yet.

- [Login with Google button (desktop)](docs/screenshots/login-desktop.png)
- [Registration with Google button (desktop)](docs/screenshots/register-desktop.png)
- [Dashboard with sample data (desktop)](docs/screenshots/dashboard-desktop.png)
- [Applications list (desktop)](docs/screenshots/applications-list-desktop.png)
- [Application details (desktop)](docs/screenshots/application-detail-desktop.png)
- [Application edit form (desktop)](docs/screenshots/application-form-desktop.png)
- [Dashboard with mobile navigation drawer open](docs/screenshots/dashboard-mobile-drawer-open.png)

The dashboard, list, detail, form and mobile drawer screenshots use sample data entered by hand and through the app's own API during browser testing (fictional companies and roles, a throwaway `@example.com` account). They are not real applications. Each screenshot was inspected for personal email addresses, cookies, tokens and secrets; the only account address visible is the throwaway one.

<!-- Screenshots to add (owner), then link them above:
  1. AI Job Match result: the Analyze match panel on an application detail page with a score,
     matched and missing skills and suggestions (docs/screenshots/job-match-result.png)
  2. Interview prep: generated technical, HR and scenario questions with one suggested answer
     expanded (docs/screenshots/interview-prep-questions.png)
  3. Mock interview report: overall, technical and communication scores with metrics
     (docs/screenshots/mock-interview-report.png)
  4. Communication test: a scenario with its evaluation (docs/screenshots/communication-test.png)
  Use fictional data only; check each image for emails, cookies, tokens and keys before committing.
-->

## Known limitations

- **AI is unverified against real Gemini.** Every AI feature is tested only with mocked network calls. Real behaviour depends on the owner's free-tier key, the chosen model names, quota and latency, and was not verified.
- **Free-tier latency and quotas.** A request can be slow or answered with 429; the server retries a failing primary model once on the fallback model and otherwise returns 502 or 429 for the user to retry. The default timeout is 15 seconds (`GEMINI_TIMEOUT_MS`), which may be too short for some models.
- **AI output can be wrong or inconsistent.** Match scores, interview scores, questions, suggested answers and the interviewer are model output: estimates and practice aids, not predictions of selection or hiring. Scores can vary between runs. Interview evaluations and communication results are not cached.
- **Privacy on the free tier.** Text, PDFs, images and answers are sent to Google's Gemini API, and free-tier prompts may be used by Google to improve its products. Email and phone stripping covers pasted text only, not PDFs or images. Do not use real personal data while testing.
- **Resume files.** The server does no PDF or image parsing or OCR of its own; Gemini reads the file. Scanned PDFs and photos with small or blurry text may give poor results. Files are limited to 2 MB; pasted text and job descriptions to 6000 characters.
- **In-memory state.** The AI response cache, the AI rate limiter and the login and registration limiters live in one process: they reset on restart, are not shared between instances, and login limits are keyed by client IP (behind a proxy this needs configuration that is not done here).
- **Voice features.** Voice input uses the browser's Web Speech API, which works best in Chrome and Edge, needs microphone permission, and in Chrome sends audio to Google's speech service. Speech recognition often omits "um" and "uh", so the filler-word count is a lower bound, and the filler list is a simple word match ("like" can be a false positive). Pace needs voice answers of at least 5 seconds and 10 words. The interview is stateless: refreshing the page loses it, and only the final report (not the transcript) is saved.
- **Accounts.** There is no email verification, password reset or account deletion flow. Google sign-in depends on owner-configured OAuth origins and was verified manually by the owner only; the automated browser run only confirmed that the button renders.
- **Applications.** Sorting by deadline in ascending order lists applications without a deadline first. There is no document upload, reminder delivery or calendar integration. The status-change rollback was verified with a simulated network failure, not by stopping the server.
- **Dashboard.** Statistics depend on the MongoDB connection and cover counts by status, a six-month trend, upcoming interviews and deadlines, and recent activity.
- **Not deployed.** The application has only been run locally. Production behaviour, including cookie settings for `NODE_ENV=production` and a single-region deployment, is not tested.
- **Tests.** There are no browser, end-to-end or client unit tests, and the CI workflow has not been observed running on GitHub.

## Future enhancements

- Deploy the client and server and verify production cookie and CORS settings.
- Interview calendar and reminders.
- Skill-gap analyzer and career advisor.
- A managed rate-limit and cache store (for example Redis) for more than one server instance.
- Server-side PDF text extraction, so resume contact details can be stripped before anything is sent to an AI service.
- End-to-end browser tests and client unit tests; email verification and password reset.

# DevTrack

**Track Applications. Analyze Skills. Accelerate Careers.**

DevTrack is a job and internship application management system for students and early-career applicants. It gives each signed-in user a private place to record opportunities and follow their application status instead of relying on scattered spreadsheets and notes.

**Demo:** TODO (owner adds a link to a 1–2 minute screen recording, for example an unlisted video).

## Problem and user workflows

**Problem.** Students applying for internships and jobs usually track applications in scattered spreadsheets, notes, and email. Deadlines and interview dates get missed, and it is hard to see how many applications are at each stage.

**Core features.** A private, per-user list of applications with status, dates, and notes; search and filters to find one quickly; and a dashboard that summarizes progress.

**Main workflows.**
1. Register or sign in (email and password, or Google).
2. Add an application with company, role, dates, status, and notes.
3. Update its status as it progresses (Wishlist → Applied → Assessment → Interview → Selected, Rejected, or Withdrawn); the list updates immediately.
4. Find applications with search, status and date filters, sorting, and pagination.
5. Open the dashboard to see totals by status, a six-month trend, upcoming interviews and deadlines, and recent activity.
6. Edit or delete an application (deleting asks for confirmation); sign out.

## Features and functionality

- Email/password registration and login with server-side password hashing.
- Google sign-in using verified Google ID tokens (requires owner-configured OAuth client IDs).
- HttpOnly cookie-backed sessions, protected routes, and session restoration.
- User-scoped application API for create, list, detail, update, status changes, and delete.
- Search by company or role, status/date filters, whitelisted sorting, and pagination.
- Dashboard API statistics from stored applications: status totals, six-month trend, upcoming interviews and deadlines, and recent activity.
- Client routes and interfaces for application list, forms, details, and a statistics dashboard.
- AI Job Match (Gemini, server-side key): an "Analyze match" panel on the application detail page gives an estimated match score, skill and keyword gaps, and suggestions from the resume and job text the user pastes. Emails and phone numbers are removed before sending. Results are estimates and suggestions, not guarantees of selection or employment.
- AI Interview Preparation (Gemini, server-side key): the **Interview prep** page generates technical, HR and scenario questions (3 to 5 each, with suggested answers) from a job role, skills, experience level and an optional job description or owned application. Each question has a practice box that returns a score out of 10, strengths, improvements and a stronger sample answer. Output is AI-generated and can be wrong.
- Mock interview and communication test: the **Mock interview** page runs a live, one-question-at-a-time interview (3 to 8 questions, follow-ups on vague answers). Answers can be spoken (browser speech recognition, questions can be read aloud) or typed. It ends with a report: overall, technical and communication scores, clarity and STAR-structure feedback, filler-word count and speaking pace, and per-answer feedback. The **Communication test** page gives four workplace scenarios scored for clarity, tone and grammar.

The Applications API and dashboard UI were exercised end to end in a real Chrome browser against the local client and server; results, including defects found and fixed, are listed under **Testing**.

## Design decisions and trade-offs

- **HttpOnly cookie instead of a token in `localStorage`.** Client JavaScript cannot read the session token, which limits what an XSS bug can steal. The cost is that cross-origin requests need credentialed CORS with an exact origin, and state-changing requests are checked for a trusted `Origin`.
- **Ownership enforced in the query.** Reads, updates, and deletes filter by both the record id and the signed-in user id, so another user's record is simply "not found" instead of revealing that it exists.
- **Strict validation at the boundary.** Zod schemas reject unknown fields and validate ids, enums, dates, and URL schemes. Search text is regex-escaped and sort fields come from an allow-list, so user input cannot become a query operator or an arbitrary sort key.
- **Google ID tokens verified on the server.** The server checks signature, audience, issuer, and verified email, so no Google client secret is needed. Linking to an existing email account only happens when Google reports the email as verified.
- **Filters live in the URL.** Search, status, dates, sort, and page are query parameters, so a refresh or the Back button restores the same view. Changing a filter resets to page 1.
- **Optimistic status changes with rollback.** The list updates immediately and reverts with an error message if the request fails, which feels fast but briefly shows state the server has not confirmed.
- **Dashboard numbers computed on the server.** Aggregations over the user's applications keep the client simple and the numbers consistent with the list; the trade-off is one extra request when the dashboard loads.
- **Plain CSS with design tokens, no UI framework.** Fewer dependencies and full control over focus rings, contrast, and touch-target sizes, at the cost of writing component styles by hand.
- **In-memory login rate limit.** Enough for a small project and easy to reason about; it resets on restart and does not work across multiple server instances (see Known limitations).

## Technologies used

- **Client:** React 19, Vite, React Router, Axios, CSS design tokens.
- **Server:** Node.js, Express, Mongoose, MongoDB, Zod.
- **Authentication:** bcryptjs password hashes, JWT in an HttpOnly cookie, Google Identity Services token verification.
- **Tests:** Node's built-in `node:test` and assertions; local HTTP smoke script uses Node's built-in `fetch`.

## Architecture

```text
Browser (React routes/components)
   │ shared Axios client, credentialed requests
   ▼
Express API ── auth middleware ── validators/controllers ── services
   │                                                      │
   └──────────────────────── Mongoose ───────────────────┘
                                  │
                                  ▼
                           MongoDB Atlas
```

### Project folders

```text
client/
  src/components/       Shared layout, form, alert, and application components
  src/context/          Authentication/session state
  src/hooks/            Reusable React hooks
  src/pages/            Login, registration, dashboard, and application routes
  src/routes/           Protected and public-only route guards
  src/services/         Shared Axios API and application/auth requests
  src/styles/           Theme tokens and application styles
  src/utils/            Client validation and API error normalization
server/
  src/config/           MongoDB connection
  src/controllers/      HTTP request/response handlers
  src/middleware/       Authentication, cookies, Express-wide errors/security
  src/models/           Mongoose User and Application schemas
  src/routes/           Authenticated API route declarations
  src/services/         Application queries/statistics and Google sign-in
  src/validators/       Strict Zod request schemas
  test/                 Database-independent node:test suites
  scripts/              Local application workflow smoke test
```

### Request flow and database

The browser sends requests through one Axios instance configured with `withCredentials`. Express checks the authentication cookie for protected routes, validates input with strict Zod schemas, and passes the authenticated user ID to application services. Services scope reads and writes to that user before Mongoose accesses MongoDB.

Collections:

- **User:** email, display name, password hash for password accounts, optional Google subject, and creation time.
- **Application:** user reference; company, role, dates, status, description, source, work mode, salary, and notes; Mongoose timestamps.

Application indexes:

- `{ user: 1, status: 1, appliedDate: -1 }` supports user-scoped status filtering and applied-date ordering.
- `{ user: 1, createdAt: -1 }` supports user-scoped recent-record queries.

Monthly dashboard counts use `appliedDate`, falling back to `createdAt` only when `appliedDate` is absent. Months are bucketed in UTC, including the current month and the five preceding months.

## API documentation

The local API base is `http://localhost:5000/api`. Protected routes require the `devtrack_token` HttpOnly cookie.

| Method | Path | Auth | Purpose and key inputs |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Service health. |
| `POST` | `/auth/register` | No | Create an account with `name`, `email`, and `password`; returns 201. |
| `POST` | `/auth/login` | No | Password login; sets the session cookie. Login attempts are rate-limited. |
| `POST` | `/auth/google` | No | Verify a Google ID credential and set the same session cookie. |
| `GET` | `/auth/me` | Yes | Restore the current user session. |
| `POST` | `/auth/logout` | No | Clear the session cookie. |
| `POST` | `/applications` | Yes | Create an application; returns 201. |
| `GET` | `/applications` | Yes | List with optional `q`, `status`, `from`, `to`, `sort`, `order`, `page`, and `limit` query parameters. Returns `data` and pagination metadata. |
| `GET` | `/applications/stats` | Yes | Per-user dashboard totals, monthly trend, upcoming interviews/deadlines, and recent activity. |
| `GET` | `/applications/:id` | Yes | Read one owned application. |
| `PATCH` | `/applications/:id` | Yes | Partially update an owned application, including status. |
| `DELETE` | `/applications/:id` | Yes | Delete an owned application. |

| `POST` | `/ai/job-match` | Yes | Compare pasted `resumeText` (max 6000) with `jobDescription` (max 6000, may default to the owned application's) and an optional `applicationId` (404 if not yours). Returns `matchScore`, `summary`, `matchedSkills`, `missingSkills` and up to 5 `suggestions`, plus a `cached` flag; saved per user. Limited to 10 requests per 15 minutes per user. Errors: 400, 401, 404, 429, 502, 503. |
| `GET` | `/ai/analyses?applicationId=&type=` | Yes | The signed-in user's saved analyses, newest first, at most 10. `applicationId` (must be owned) and `type` (`job-match` default, `interview-questions`, `interview-evaluation`, `interview-live-report` or `communication-evaluation`) are optional filters. |
| `POST` | `/ai/interview/questions` | Yes | Body `jobRole` (2-100), `skills` (max 20, each 1-50), `experienceLevel` (`Fresher`, `Junior` or `Mid`), optional `jobDescription` (max 6000) and owned `applicationId` (404 otherwise; the description may default from it). Returns `{ technical, hr, scenario }`, each 3 to 5 `{ question, suggestedAnswer }`, with a top-level `cached` flag; saved as `interview-questions`. Shares the AI rate limit. Errors: 400, 401, 404, 429, 502, 503. |
| `POST` | `/ai/interview/evaluate` | Yes | Body `question` (1-300), `answer` (1-4000), `jobRole` (2-100). Returns `{ score` (integer 1-10), `strengths` (max 5), `improvements` (max 5), `suggestedAnswer }`; saved as `interview-evaluation` with only a hash of the input (the answer text is not stored). Shares the AI rate limit. Errors: 400, 401, 429, 502, 503. |
| `POST` | `/ai/interview/live/next` | Yes | Stateless interviewer turn. Body: the interview setup (`jobRole`, `experienceLevel`, `skills`, optional `jobDescription`, `totalQuestions` 3-8) and `history` (alternating `interviewer`/`candidate` turns, candidate answers max 2000 characters, optional `durationSec`). Returns `{ done, questionNumber, message, kind }`; `done: true` (no AI call) once every question is answered. Nothing is stored. Own limit of 40 requests per 15 minutes per user. Errors: 400, 401, 429, 502, 503. |
| `POST` | `/ai/interview/live/report` | Yes | Same body; the history must end with a candidate answer. Returns `overallScore`, `technicalScore`, `communicationScore` (integers 1-10), `summary`, `clarityFeedback`, `structureFeedback`, `strengths`, `improvements`, `perAnswer`, and `metrics` (filler words, words per minute) computed by the server from the answer text. Saved as `interview-live-report` with a hash and the report only (no transcript). Same limit as above. |
| `POST` | `/ai/communication/quiz` | Yes | Body `jobRole`, `experienceLevel`. Returns 3 to 5 workplace scenarios `{ kind, prompt, tips }`. Same limit as above. |
| `POST` | `/ai/communication/evaluate` | Yes | Body `prompt`, `response` (max 2000), `jobRole`. Returns `score` (1-10), `clarity`, `tone`, `grammar`, `strengths`, `improvements`, `improvedVersion`; saved as `communication-evaluation` (hash and result only). Same limit as above. |

Malformed application IDs return 400. An absent record and a record belonging to another user both return 404.

## Setup and installation

### Prerequisites

- Node.js 20+ and npm.
- A MongoDB Atlas cluster and database user.
- A Google Cloud OAuth 2.0 Web application client for Google sign-in (optional for password auth).

### Clone and install (PowerShell)

```powershell
git clone https://github.com/Abinayasuresh196/DevTrack.git
cd DevTrack
npm --prefix server install
npm --prefix client install
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Edit the two local `.env` files on your machine only. Never commit or share their contents. Environment variable names:

- **Server:** `PORT`, `MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGIN`, `CLIENT_URL`, `NODE_ENV`, `GOOGLE_CLIENT_ID`, and for AI Job Match `GEMINI_API_KEY`, `GEMINI_MODEL` (primary model) and `GEMINI_FALLBACK_MODEL` (tried once if the primary returns 429, 500 or 503) and optional `GEMINI_TIMEOUT_MS` (per-request timeout; defaults to 15000), and optional `AI_RATE_LIMIT_MAX` (AI requests per user per window; defaults to 30) and `AI_RATE_LIMIT_WINDOW_MINUTES` (window length; defaults to 15). Invalid values (non-numeric, zero, negative) fall back to the defaults. Names only: set the values in your local `server/.env`; model names are never hard-coded.
- **Client:** `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID`.

`MONGODB_URI` must point to the owner-provided Atlas database. Generate a long random `JWT_SECRET`. Set `CORS_ORIGIN` and `CLIENT_URL` to the exact client origin, normally `http://localhost:5173`. Set `VITE_API_URL` to `http://localhost:5000/api`. The Google client ID is public configuration; use the same OAuth web client ID for `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`. No Google client secret is needed by this ID-token verification flow.

To configure MongoDB Atlas, create a project and cluster, create a database user with a strong password, allow the development machine's IP in Network Access, and select **Connect → Drivers** to obtain the connection string. Replace its database/user placeholders in local `server/.env`; do not paste it into source code, issues, or screenshots.

To configure Google sign-in, create an OAuth consent configuration and a **Web application** OAuth client in Google Cloud Console. Add the exact Vite origin (for example `http://localhost:5173`) to **Authorized JavaScript origins**. Put the client ID in the two local environment variables above, then restart Vite and the server. Keep any credentials private and never place them in client source; the application sends Google's returned ID credential to the server for signature, audience, issuer, and verified-email checks.

## How to run

Open two PowerShell terminals at the repository root.

**Server:**

```powershell
npm --prefix server run dev
```

Health check: `http://localhost:5000/api/health`.

**Client:**

```powershell
npm --prefix client run dev
```

Open `http://localhost:5173`.

**Tests, lint, build, and API smoke test:**

```powershell
npm --prefix server test
npm --prefix client run lint
npm --prefix client run build
node server/scripts/smoke-applications.mjs
```

The smoke script targets `http://localhost:5000/api` by default, creates two throwaway users, performs two login requests, exercises application CRUD/search/filter/pagination/stats and cross-user 404 isolation, deletes the applications it created, and prints the generated emails so the owner can remove the test accounts. Do not point it at production data.

## Screenshots

Captured from the running application (Chrome, 1280 px wide; 390 px for the drawer):

- [Login with Google button (desktop)](docs/screenshots/login-desktop.png)
- [Registration with Google button (desktop)](docs/screenshots/register-desktop.png)
- [Dashboard with sample data (desktop)](docs/screenshots/dashboard-desktop.png)
- [Applications list (desktop)](docs/screenshots/applications-list-desktop.png)
- [Application details (desktop)](docs/screenshots/application-detail-desktop.png)
- [Application edit form (desktop)](docs/screenshots/application-form-desktop.png)
- [Dashboard with mobile navigation drawer open](docs/screenshots/dashboard-mobile-drawer-open.png)

The dashboard, list, detail, form, and mobile drawer screenshots use sample data entered by hand and through the app's own API during browser testing (fictional companies and roles, a throwaway `@example.com` account). They are not real applications. Each screenshot was inspected for personal email addresses, cookies, tokens, and secrets; the only account address visible is the throwaway one.

## Testing

Results of the most recent verification pass (all commands and browser steps were executed and observed):

- `npm --prefix server test`: **30 passed, 0 failed**.
- `npm --prefix client run lint`: **passed**.
- `npm --prefix client run build`: **passed** (JavaScript 365.39 kB / 115.40 kB gzip, CSS 20.85 kB / 4.58 kB gzip).
- `node server/scripts/smoke-applications.mjs` is an API smoke script; it was not re-run in this pass.

Browser verification (Chrome driven through the DevTools protocol; one throwaway account, 14 sample applications, one UI login):

- **Applications:** empty state; required-field, invalid-URL and server-side (length) errors shown on the matching field; create, edit with persistence after a hard refresh; detail view; quick status change; delete confirmation dialog (focus moves in, `Esc` cancels and returns focus to the trigger, confirm deletes and the count updates).
- **Search, filters, sort, pagination:** debounced search by company and role, including `(`, `[`, `.*`, `\`, `$`, `^`, `|` treated as literal text; status and date-range filters and their combinations; all four sort fields in both directions; 14 records over two pages; page resets when filters change; the "no results for these filters" state differs from the empty-account state; query parameters survive a hard refresh and Back.
- **Dashboard:** every number (totals, status counts, six-month trend, upcoming interviews, deadlines, recent activity) matched values computed independently from the API data; an empty account shows zeros and empty states; charts have text labels and accessible tables.
- **Auth regression:** protected routes redirect with no flash of protected content; refresh on `/dashboard`, `/applications` and a detail page keeps the session; logout followed by browser Back does not reveal protected pages.
- **Accessibility and responsive:** mobile drawer (focus on close button, focus trapped, `Esc`/backdrop close and return focus to the menu button, Applications link works); keyboard-only add, status change and delete; visible focus ring at every stop; no horizontal overflow on login, register, dashboard, applications, detail, new and edit pages at 360, 390, 768, 1024, 1280 and 1536 px; main touch targets at least 44 px at 390 px.
- **Console:** no React warnings and no uncaught exceptions. Remaining messages were expected: the logged-out `401` from `/api/auth/me`, deliberate validation tests (`400`/`404`), a simulated offline failure, Vite development messages, and third-party Google Identity Services messages.

Defects found in this pass and fixed:

- Server-side validation errors for Source, Location, Salary, Interview date, descriptions and notes were not shown next to their fields (only a generic alert).
- After deleting an application with the keyboard, focus was lost to the page body; it now moves to the page heading.
- Requesting a page past the last page (for example a stale URL) showed an empty page with no controls; it now falls back to the last page.
- The search and date filter inputs had no visible keyboard focus ring.
- The application row title link was only 24 px tall on mobile; it is now 44 px.
- The status chart's screen-reader summary omitted the Wishlist and Withdrawn statuses.
- The top bar said "Dashboard" on application pages, the filter card had no padding, and the sign-in side panel still said application tracking was "coming soon".

AI Job Match verification (Stage 1):

- `npm --prefix server test`: see the latest run reported with the AI rework (mocked `fetch` only: valid result, invalid JSON then retry, primary 503 then fallback, missing key 503, upstream auth error 502 without the key, input validation, other user's `applicationId` 404, cache hit, rate limit 429, unauthenticated 401, sanitizer). No real Gemini call is made by the tests.
- `npm --prefix client run lint`: **passed**. `npm --prefix client run build`: **passed**.
- Not verified: the Analyze match panel in a real browser, and any real Gemini call (no API key was configured in this pass).

Not verified:

- The status-change failure was simulated with the browser's offline mode; the real server was not stopped during the test.
- Google sign-in was verified manually by the owner with a real Google account; the automated browser run only confirmed that the button renders on login and register.
- Production deployment behavior.

### AI Job Match: PDF and image resume

The "Analyze match" panel has a **Resume source** choice: paste text, or upload a PDF.

- **How it works:** the browser reads the PDF with `FileReader` and sends it as base64 in `resumePdfBase64` on the existing `POST /ai/job-match`. Exactly one of `resumeText` or `resumePdfBase64` is required. The server forwards it to Gemini as an `inline_data` part (`application/pdf`) before the text prompt; Gemini reads the PDF itself, so no parser or upload library is added.
- **Limits:** PDF up to 2 MB decoded, enforced in the browser and on the server (valid base64, decoded size, and the `%PDF-` signature; otherwise 400). Only `POST /ai/job-match` accepts the larger JSON body (3 MB), and only for signed-in users; every other route keeps the default limit. Scanned/image-only PDFs may give poor results.
- **Storage:** the PDF and its base64 are never saved or logged. The cache key and the stored `inputHash` are a SHA-256 of user id, PDF bytes, job description and application id (hash only) plus the result.
- **Privacy trade-off:** email and phone stripping applies to pasted text only. A PDF is sent to Google's Gemini API as is, so its contact details are not removed. On the free tier Google may use prompts to improve its products; do not upload real personal data while testing.
- **Images:** PNG, JPEG or WebP (same 2 MB limit) are sent as `resumeImageBase64` plus `resumeImageMimeType`. The server checks the file's magic bytes against the declared type and sends it to Gemini as `inline_data`. Exactly one of text, PDF or image is allowed. Image text is read by Gemini itself (no OCR library); photos with small or blurry text may score poorly. The same storage and privacy rules apply, and the same hash-only storage.
- **Errors:** wrong type, bad base64 or too large gives 400. If Gemini cannot read the PDF or returns unusable output, the existing 502 path is used.

## Security notes

- Passwords are hashed server-side with bcryptjs. JWTs are sent in the `devtrack_token` HttpOnly cookie, not exposed to client JavaScript storage.
- Google ID credentials are verified server-side for signature, audience, issuer, and verified email; the server issues the existing session cookie.
- Application reads, updates, and deletes include both record ID and authenticated user ID. Other users' records are reported as not found.
- Zod request schemas reject unknown fields and validate IDs, enums, dates, and URL schemes. Search input is regex-escaped and sort fields are allow-listed.
- The server uses Helmet, credentialed origin-restricted CORS, origin checks on state-changing requests, and rate limits on authentication.
- `.env` files and secrets must stay local and untracked. Never put secrets in `VITE_*` variables or screenshots.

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

## Known limitations

- Sorting by deadline in ascending order lists applications that have no deadline first.
- The status-change rollback was verified with a simulated network failure, not by stopping the server.
- Dashboard statistics depend on the local MongoDB connection and currently cover the basic counts, monthly trend, upcoming interviews and deadlines, and recent activity.
- Application tracking supports the implemented fields and status workflow; there is no document upload, reminder delivery, or calendar integration.
- Google sign-in depends on owner-configured Google OAuth consent/origin settings and credentials. It was verified manually by the owner with a real Google account; the automated browser run only confirmed that the button renders.
- The login rate limit is in-memory and intended for this small internship project, not horizontally scaled production traffic.
- AI Job Match: the response cache and the AI rate limiter are in-memory and per process, so they reset on restart and are not shared across instances. Scores are model estimates and may vary between runs; resume text must be pasted (no file upload). A real Gemini call has not been verified; it needs an owner-configured `GEMINI_API_KEY` and `GEMINI_MODEL`.
- AI Job Match limits: the free Gemini tier has rate and quota limits, and Google may use free-tier prompts to improve its products, so do not paste real personal data while testing. The server does no PDF parsing of its own: a resume is either pasted text or a PDF handed to Gemini (see AI Job Match: PDF resume). Pasted text is limited to 6000 characters each for resume and job description. Results are estimates, not guarantees.

- AI Interview Preparation limits: the free Gemini tier can be slow (a request may take up to a minute) and is rate limited, and the 10-per-15-minutes AI limit is shared with Job Match. The question cache and the rate limiter are in-memory and reset on restart. Questions, scores and suggested answers are AI output and can be wrong or inconsistent between runs; an evaluation score is a rough guide, not a hiring prediction. Evaluations are not cached. Do not enter real personal data while testing; the text is sent to Google's Gemini API.

- Mock interview limits: voice uses the browser's Web Speech API, which works best in Chrome and Edge, needs microphone permission, and in Chrome sends audio to Google's speech service; DevTrack itself never records or stores audio. Speech recognition often omits "um" and "uh", so the filler-word count is a lower bound, and the filler list is a simple word match ("like" can be a false positive). Pace needs voice answers of at least 5 seconds and 10 words. The interviewer and the scores are AI output and can be wrong or inconsistent; they are practice aids, not predictions. The interview is stateless: refreshing the page loses it, and only the final report (not the transcript) is saved. The live endpoints have their own in-memory limit of 40 requests per 15 minutes per user, which resets on restart.

## Future enhancements

- Interview preparation and answer evaluation.
- Skill-gap analyzer and career advisor.
- Interview calendar and reminders.
- AI job-match analysis (not implemented in this phase).
- Production deployment hardening, monitoring, and a managed rate-limit store.

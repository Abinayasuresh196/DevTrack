# DevTrack client

The React/Vite client is part of the DevTrack application. See the [root README](../README.md) for project architecture, setup, environment variable names, run commands, API documentation, test results, security notes, screenshots, and limitations.

The client uses the shared Axios service with credentialed requests, restores sessions through `/auth/me`, and protects the dashboard and application routes. The client has pages for sign-in and registration, the dashboard, applications (list, detail, form), AI Job Match (on the application detail page), Interview prep, Mock interview and Communication test. Scripts: `npm run dev` (port 5173), `npm run build`, `npm run lint`, `npm run preview`. Consult the root README for the verification status of each feature; the AI pages have not been browser-verified.

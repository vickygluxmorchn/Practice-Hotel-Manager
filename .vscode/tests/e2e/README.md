# Browser test (optional)

Drives the real manager UI against the real API: sign-in and refusal, accepting an order,
creating an order from the form, every module page, logout, and the partner-login refusal.

Requirements: the backend and frontend running (see the main README), with demo data loaded.

```bash
mkdir e2e && cd e2e
npm init -y
npm install puppeteer-core @sparticuz/chromium
cp ../tests/e2e/e2e.mjs .
node e2e.mjs
```

It expects the frontend at http://localhost:5173 (`npm run dev`, or `npm run preview` after a build)
and the API at http://127.0.0.1:8000. It leaves a few test orders in the database.

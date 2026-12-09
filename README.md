# Ateres Rochel Leah Simcha Gemach — standalone website

This is an independent Node.js website. It does not use Wix.

## Included
- Public item catalog with search and category filters.
- Request form with pickup and return dates.
- Availability check based on administrator-approved and checked-out bookings.
- If dates are unavailable, visitors see the earliest date a booking of the same length is expected to fit.
- Private admin dashboard protected by a shared password.
- Admin can add/hide items, set quantity, see private borrower details, and change request status.
- SQLite database persists inventory, requests, and sessions.

## Run locally
1. Install Node.js 20 or newer.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env` and set:
   - `ADMIN_PASSWORD`: shared admin password, at least 12 characters.
   - `SESSION_SECRET`: random secret, at least 32 characters.
4. Export those values into your shell environment (or use a local dotenv runner of your choice), then run `npm start`.
5. Open `http://localhost:3000`; admin dashboard is at `http://localhost:3000/admin`.

For example on macOS/Linux:
```sh
export ADMIN_PASSWORD='a-long-unique-shared-password'
export SESSION_SECRET='a-random-secret-at-least-32-characters-long'
npm start
```

## Publish independently of Wix
Deploy this Node.js project to a host that supports persistent Node processes and persistent disk storage (for example, a small VPS or a Node host with a persistent volume). Set `ADMIN_PASSWORD`, `SESSION_SECRET`, and `NODE_ENV=production` in the host's environment settings. Attach persistent storage for the `data/` directory. Do not deploy this app to static-only hosting: it needs its server and SQLite database. Use HTTPS.

## Important setup notes
- The initial catalog seed contains 91 listings transcribed from the supplied 50-page Ateres Rochel Leah catalog: tablecloths, runners, centrepieces, vases, florals, candle holders and accessories. Quantities are entered from the printed catalog where stated. Descriptions and photos are generic placeholders; upload/replace them with the actual item photos and verify quantities before opening public requests. Some catalog entries say “almost all letters” or do not specify a count; those are provisionally shown as quantity 1 and should be corrected by the admin.
- The website only exposes availability dates and never exposes borrower names or contact details publicly.
- Pending requests do not reserve inventory. Only approved and checked-out requests block dates. Review requests and approve them promptly.
- The availability response is an estimate based on the current approved booking calendar. It is not a confirmed reservation until an administrator approves it.
- This starter intentionally does not send email notifications, as requested.
- A shared password is simple but less auditable than separate named accounts. Anyone with the password has full admin access. Change it by updating `ADMIN_PASSWORD` in hosting settings and restarting the app.
- Back up the `data/` directory regularly. It contains private borrower information.

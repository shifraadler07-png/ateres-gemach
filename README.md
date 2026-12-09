# Ateres Rochel Leah Simcha Gemach

Node.js lending catalog with a PostgreSQL database (Neon-compatible).

## Required environment variables
- `ADMIN_PASSWORD`: shared admin password, at least 12 characters.
- `SESSION_SECRET`: random secret, at least 32 characters.
- `DATABASE_URL`: Neon PostgreSQL connection string. Keep it private; never commit it.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Set the three environment variables above.
4. Run `npm start` and open `http://localhost:3000`.

On first startup, the app creates its PostgreSQL tables and inserts the 91 starter catalog listings only if the items table is empty. Admin sessions are stored in PostgreSQL too.

## Moving an existing SQLite installation
This release does not automatically copy records from a running Render SQLite file into Neon. Before switching a live service, export and import the existing `items` and `requests` records, then verify counts and sample bookings. Do not point a live deployment at an empty Neon database until this transfer is complete. The old SQLite database may contain borrower details and must be handled privately.

## Deploying
Set `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET`, and `NODE_ENV=production` in the hosting provider. Use the Neon pooled connection string (with SSL enabled). Do not put credentials in GitHub or share them in chat. No hosting settings are changed by this code update.

## Privacy and operations
- Borrower details are visible only to signed-in admins.
- Only approved and checked-out requests block availability.
- Availability checks are estimates until an admin approves a request.
- Back up the Neon database regularly.
- The initial catalog descriptions and images are placeholders; verify inventory and replace photos before public launch.

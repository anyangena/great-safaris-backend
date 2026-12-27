# Great Safaris Backend

Node/Express API behind [The Great Safaris](https://claude.ai/artifact/DsHntmHEYh7Gh9P3g3HD6H) booking form: a Postgres-backed
catalog of vehicles and tour packages, a `/api/bookings` endpoint, and a thin
Pesapal (M-Pesa + card) deposit integration.

For the actual deploy steps (Neon + Render, free tier), use the
**Great Safaris Deployment** checklist artifact — this README only covers
what's inside the zip.

## Local development

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL at minimum
npm run migrate
npm run seed
npm start
```

Then check:

- `GET  /health` → `{"ok":true,...}`
- `GET  /api/vehicles` → 6 vehicles
- `GET  /api/tours` → 6 tour packages
- `POST /api/bookings` → creates a booking, returns `{ reference, quotedTotal, depositAmount, ... }`
- `GET  /api/bookings` (header `X-Admin-Key: <ADMIN_API_KEY>`) → recent bookings

## Environment variables

See `.env.example` for the full list. The important ones:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string (Neon, etc.) |
| `ADMIN_API_KEY` | Shared secret for the `GET /api/bookings` admin listing |
| `CORS_ORIGIN` | The site's exact origin, so the browser's fetch calls are allowed |
| `APP_BASE_URL` | The backend's own public URL (used for Pesapal callback defaults) |
| `DEPOSIT_PERCENT` | % of the quoted total collected as a deposit (default 30) |

## Getting Pesapal credentials

Until `PESAPAL_CONSUMER_KEY` / `PESAPAL_CONSUMER_SECRET` are set, bookings are
still recorded normally but `submitOrder()` returns a stub response — no real
charge is attempted, and the booking form still shows its "request received"
confirmation.

To accept real M-Pesa/card deposits:

1. Register a merchant account at [developer.pesapal.com](https://developer.pesapal.com/) (sandbox) and, when ready to go live, at
   [pesapal.com](https://www.pesapal.com/) (production merchant account — this
   involves a short KYC/business verification step).
2. From the developer dashboard, create an app to get a **Consumer Key** and
   **Consumer Secret**. Sandbox and production keys are separate — don't mix
   them.
3. Register an **IPN (Instant Payment Notification) URL** — point it at
   `https://<your-backend>.onrender.com/api/pesapal/ipn` (add that route if
   you want automatic payment confirmation; it isn't included yet since it
   needs a live backend URL to register against). Registering it returns an
   **IPN ID** — that's `PESAPAL_IPN_ID`.
4. Set `PESAPAL_CONSUMER_KEY`, `PESAPAL_CONSUMER_SECRET`, `PESAPAL_IPN_ID` and
   `PESAPAL_ENV` (`sandbox` while testing, `production` once live) in Render's
   Environment tab, then redeploy.
5. Test with Pesapal's sandbox test card numbers / sandbox M-Pesa simulator
   before switching `PESAPAL_ENV` to `production`.

## Project structure

```
src/
  server.js          Express app + route mounting
  pesapal.js          Pesapal auth + SubmitOrderRequest client (stubs until keys are set)
  db/
    pool.js           pg Pool, reads DATABASE_URL
    migrate.js         creates vehicles / tour_packages / bookings tables
    seed.js             inserts the 6 vehicles + 6 tour packages shown on the site
  routes/
    catalog.js          GET /api/vehicles, GET /api/tours
    bookings.js          POST /api/bookings, GET /api/bookings (admin)
```
# great-safaris-backend

require('dotenv').config();
const pool = require('./pool');

const SQL = `
CREATE TABLE IF NOT EXISTS vehicles (
  id            SERIAL PRIMARY KEY,
  slug          TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  seats         INTEGER NOT NULL,
  drive         TEXT NOT NULL,
  transmission  TEXT NOT NULL,
  price_per_day INTEGER NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tour_packages (
  id              SERIAL PRIMARY KEY,
  slug            TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  nights          INTEGER NOT NULL,
  price_per_person INTEGER NOT NULL,
  best_season     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bookings (
  id                  SERIAL PRIMARY KEY,
  reference           TEXT UNIQUE NOT NULL,
  service_type        TEXT NOT NULL CHECK (service_type IN ('vehicle', 'tour')),
  vehicle_slug        TEXT REFERENCES vehicles(slug),
  tour_slug           TEXT REFERENCES tour_packages(slug),
  start_date          DATE NOT NULL,
  party_size          INTEGER NOT NULL,
  full_name           TEXT NOT NULL,
  email               TEXT NOT NULL,
  phone               TEXT NOT NULL,
  notes               TEXT,
  preferred_pay_method TEXT NOT NULL CHECK (preferred_pay_method IN ('mpesa', 'card')),
  quoted_total        NUMERIC,
  deposit_amount      NUMERIC,
  status              TEXT NOT NULL DEFAULT 'pending_review',
  pesapal_order_id    TEXT,
  pesapal_tracking_id TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON bookings(created_at DESC);
`;

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query(SQL);
    console.log('Database schema is up to date.');
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

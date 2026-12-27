const express = require('express');
const crypto = require('crypto');
const pool = require('../db/pool');
const { submitOrder } = require('../pesapal');

const router = express.Router();

function generateReference() {
  const num = crypto.randomInt(10000, 99999);
  return `GS-${num}`;
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post('/', async (req, res, next) => {
  try {
    const {
      serviceType,
      vehicleSlug,
      tourSlug,
      startDate,
      partySize,
      fullName,
      email,
      phone,
      notes,
      preferredPayMethod,
    } = req.body || {};

    if (!['vehicle', 'tour'].includes(serviceType)) {
      return res.status(400).json({ message: 'serviceType must be "vehicle" or "tour".' });
    }
    if (serviceType === 'vehicle' && !vehicleSlug) {
      return res.status(400).json({ message: 'vehicleSlug is required for a vehicle booking.' });
    }
    if (serviceType === 'tour' && !tourSlug) {
      return res.status(400).json({ message: 'tourSlug is required for a tour booking.' });
    }
    if (!startDate || Number.isNaN(Date.parse(startDate))) {
      return res.status(400).json({ message: 'A valid startDate is required.' });
    }
    if (!Number.isInteger(partySize) || partySize < 1) {
      return res.status(400).json({ message: 'partySize must be a positive whole number.' });
    }
    if (!fullName || !fullName.trim()) {
      return res.status(400).json({ message: 'fullName is required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'A valid email is required.' });
    }
    if (!phone || !phone.trim()) {
      return res.status(400).json({ message: 'phone is required.' });
    }
    if (!['mpesa', 'card'].includes(preferredPayMethod)) {
      return res.status(400).json({ message: 'preferredPayMethod must be "mpesa" or "card".' });
    }

    // Look up the catalog item to compute a quoted total server-side —
    // never trust a price sent from the client.
    let item;
    let quotedTotal;
    if (serviceType === 'vehicle') {
      const { rows } = await pool.query('SELECT * FROM vehicles WHERE slug = $1', [vehicleSlug]);
      item = rows[0];
      if (!item) return res.status(404).json({ message: 'Unknown vehicle.' });
      quotedTotal = item.price_per_day * 3; // 3-day minimum hire, per the site's fine print
    } else {
      const { rows } = await pool.query('SELECT * FROM tour_packages WHERE slug = $1', [tourSlug]);
      item = rows[0];
      if (!item) return res.status(404).json({ message: 'Unknown tour package.' });
      quotedTotal = item.price_per_person * partySize;
    }

    const depositPercent = Number(process.env.DEPOSIT_PERCENT || 30);
    const depositAmount = Math.round((quotedTotal * depositPercent) / 100);
    const reference = generateReference();

    const { rows: inserted } = await pool.query(
      `INSERT INTO bookings
        (reference, service_type, vehicle_slug, tour_slug, start_date, party_size,
         full_name, email, phone, notes, preferred_pay_method, quoted_total, deposit_amount)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id, reference, quoted_total AS "quotedTotal", deposit_amount AS "depositAmount"`,
      [
        reference,
        serviceType,
        serviceType === 'vehicle' ? vehicleSlug : null,
        serviceType === 'tour' ? tourSlug : null,
        startDate,
        partySize,
        fullName.trim(),
        email,
        phone.trim(),
        notes || null,
        preferredPayMethod,
        quotedTotal,
        depositAmount,
      ]
    );

    const booking = inserted[0];

    // Fire off (or stub) a Pesapal order for the deposit. Failure here
    // should not fail the booking request — the team can still follow up
    // manually, per the site's "What happens next" copy.
    let pesapal = null;
    try {
      pesapal = await submitOrder({
        reference: booking.reference,
        amount: depositAmount,
        description: `Great Safaris deposit — ${booking.reference}`,
        email,
        phone,
        firstName: fullName.trim().split(' ')[0],
        lastName: fullName.trim().split(' ').slice(1).join(' '),
      });
      if (pesapal.order_tracking_id) {
        await pool.query('UPDATE bookings SET pesapal_tracking_id = $1 WHERE id = $2', [
          pesapal.order_tracking_id,
          booking.id,
        ]);
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Pesapal submitOrder failed:', err.message);
    }

    res.status(201).json({
      reference: booking.reference,
      quotedTotal: booking.quotedTotal,
      depositAmount: booking.depositAmount,
      depositPercent,
      payment: pesapal,
    });
  } catch (err) {
    next(err);
  }
});

// Admin: list recent bookings. Protected by a shared secret header rather
// than a login system, since this is meant to be hit from a small internal
// tool or curl, not a public dashboard.
router.get('/', async (req, res, next) => {
  try {
    const key = req.header('X-Admin-Key');
    if (!key || key !== process.env.ADMIN_API_KEY) {
      return res.status(401).json({ message: 'Missing or invalid X-Admin-Key header.' });
    }
    const { rows } = await pool.query(
      `SELECT reference, service_type AS "serviceType", vehicle_slug AS "vehicleSlug",
              tour_slug AS "tourSlug", start_date AS "startDate", party_size AS "partySize",
              full_name AS "fullName", email, phone, notes, preferred_pay_method AS "preferredPayMethod",
              quoted_total AS "quotedTotal", deposit_amount AS "depositAmount", status,
              created_at AS "createdAt"
       FROM bookings ORDER BY created_at DESC LIMIT 200`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

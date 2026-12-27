const express = require('express');
const pool = require('../db/pool');

const router = express.Router();

router.get('/vehicles', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT slug, name, seats, drive, transmission, price_per_day AS "pricePerDay" FROM vehicles ORDER BY price_per_day DESC'
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/tours', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT slug, name, nights, price_per_person AS "pricePerPerson", best_season AS "bestSeason" FROM tour_packages ORDER BY price_per_person ASC'
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

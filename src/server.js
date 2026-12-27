require('dotenv').config();
const express = require('express');
const cors = require('cors');

const catalogRoutes = require('./routes/catalog');
const bookingRoutes = require('./routes/bookings');

const app = express();

app.use(express.json());

const corsOrigin = process.env.CORS_ORIGIN;
app.use(
  cors({
    origin: corsOrigin || true,
  })
);

app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'great-safaris-backend', time: new Date().toISOString() });
});

app.use('/api', catalogRoutes);
app.use('/api/bookings', bookingRoutes);

// 404
app.use((req, res) => {
  res.status(404).json({ message: 'Not found.' });
});

// Central error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on our end. Please try again shortly.' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Great Safaris backend listening on port ${PORT}`);
});

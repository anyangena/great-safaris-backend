require('dotenv').config();
const pool = require('./pool');

const vehicles = [
  { slug: 'land-cruiser-300', name: 'Land Cruiser 300 (Safari 4x4)', seats: 7, drive: '4x4', transmission: 'Auto', pricePerDay: 25000 },
  { slug: 'land-cruiser-prado', name: 'Land Cruiser Prado', seats: 7, drive: '4x4', transmission: 'Auto', pricePerDay: 18000 },
  { slug: 'hiace-safari-van', name: 'Hiace Safari Van', seats: 8, drive: '2WD', transmission: 'Manual', pricePerDay: 20000 },
  { slug: 'land-rover-defender-110', name: 'Land Rover Defender 110', seats: 5, drive: '4x4', transmission: 'Manual', pricePerDay: 22000 },
  { slug: 'nissan-patrol', name: 'Nissan Patrol', seats: 6, drive: '4x4', transmission: 'Auto', pricePerDay: 19000 },
  { slug: 'toyota-axio-sedan', name: 'Toyota Axio Sedan', seats: 4, drive: '2WD', transmission: 'Auto', pricePerDay: 6500 },
];

const tours = [
  { slug: 'maasai-mara-classic', name: 'Maasai Mara Classic (3 days)', nights: 2, pricePerPerson: 65000, bestSeason: 'Jun-Oct' },
  { slug: 'amboseli-kilimanjaro-views', name: 'Amboseli & Kilimanjaro Views (2 days)', nights: 1, pricePerPerson: 42000, bestSeason: 'Year-round' },
  { slug: 'tsavo-east-west-explorer', name: 'Tsavo East & West Explorer (4 days)', nights: 3, pricePerPerson: 88000, bestSeason: 'Jan-Mar' },
  { slug: 'lake-nakuru-day-safari', name: 'Lake Nakuru Day Safari (1 day)', nights: 0, pricePerPerson: 18500, bestSeason: 'Year-round' },
  { slug: 'great-migration-special', name: 'Great Migration Special (4 days)', nights: 3, pricePerPerson: 110000, bestSeason: 'Jul-Oct' },
  { slug: 'diani-beach-wildlife-combo', name: 'Diani Beach & Wildlife Combo (5 days)', nights: 4, pricePerPerson: 135000, bestSeason: 'Year-round' },
];

async function seed() {
  const client = await pool.connect();
  try {
    for (const v of vehicles) {
      await client.query(
        `INSERT INTO vehicles (slug, name, seats, drive, transmission, price_per_day)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name, seats = EXCLUDED.seats, drive = EXCLUDED.drive,
           transmission = EXCLUDED.transmission, price_per_day = EXCLUDED.price_per_day`,
        [v.slug, v.name, v.seats, v.drive, v.transmission, v.pricePerDay]
      );
    }
    for (const t of tours) {
      await client.query(
        `INSERT INTO tour_packages (slug, name, nights, price_per_person, best_season)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name, nights = EXCLUDED.nights,
           price_per_person = EXCLUDED.price_per_person, best_season = EXCLUDED.best_season`,
        [t.slug, t.name, t.nights, t.pricePerPerson, t.bestSeason]
      );
    }
    console.log(`Seeded ${vehicles.length} vehicles and ${tours.length} tour packages.`);
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});

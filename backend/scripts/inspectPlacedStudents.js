import { pool } from '../config/db.js';

async function main() {
  try {
    const placedSample = await pool.query("SELECT id, name, college_id, placement_status, placed_at, package FROM students WHERE placement_status = 'Placed' LIMIT 10");
    console.log('Placed students sample:', placedSample.rows);

    const nonNullPlacedAt = await pool.query("SELECT id, name, college_id, placement_status, placed_at, package FROM students WHERE placed_at IS NOT NULL LIMIT 10");
    console.log('Non-null placed_at students:', nonNullPlacedAt.rows);

    // Also check company offers and placement tables
    const offers = await pool.query("SELECT * FROM offers LIMIT 5");
    console.log('Offers sample:', offers.rows);

    const placementStats = await pool.query("SELECT * FROM placement_statistics LIMIT 5");
    console.log('placement_statistics sample:', placementStats.rows);

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

main();


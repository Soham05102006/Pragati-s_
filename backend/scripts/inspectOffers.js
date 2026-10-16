import { pool } from '../config/db.js';

async function test() {
  try {
    const cols = await pool.query(
      `SELECT column_name, data_type, is_nullable, column_default 
       FROM information_schema.columns 
       WHERE table_name = 'offers' 
       ORDER BY ordinal_position`
    );
    console.log('Columns:');
    console.table(cols.rows);

    const rows = await pool.query('SELECT * FROM offers LIMIT 5');
    console.log('Current rows in offers:');
    console.table(rows.rows);
  } catch (err) {
    console.error(err);
  } finally {
    process.exit(0);
  }
}
test();

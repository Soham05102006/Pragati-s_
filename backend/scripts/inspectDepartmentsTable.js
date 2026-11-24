import { pool } from '../config/db.js';

async function main() {
  try {
    const res = await pool.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'departments' ORDER BY ordinal_position"
    );
    console.log("Columns of departments:", res.rows);
    const dRes = await pool.query("SELECT * FROM departments LIMIT 5");
    console.log("Sample departments:", dRes.rows);
  } catch (err) {
    console.error("Error:", err.message);
  } finally {
    await pool.end();
  }
}

main();


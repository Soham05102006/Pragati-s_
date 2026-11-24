import { pool } from '../config/db.js';

async function main() {
  try {
    const res = await pool.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'interview_rounds' ORDER BY ordinal_position"
    );
    console.log("Columns of interview_rounds:", res.rows);
  } catch (err) {
    console.error("Error:", err.message);
  } finally {
    await pool.end();
  }
}

main();


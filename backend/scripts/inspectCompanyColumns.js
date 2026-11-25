import { pool } from '../config/db.js';

async function check() {
  const res = await pool.query("SELECT * FROM companies LIMIT 1");
  console.log("Company keys:", Object.keys(res.rows[0]));
  console.log("Sample company:", res.rows[0]);
  process.exit(0);
}

check().catch(console.error);


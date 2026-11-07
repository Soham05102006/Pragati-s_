import { pool } from '../config/db.js';

async function main() {
  try {
    for (const t of ['interview_rounds', 'placement_interview_rounds', 'interviews', 'placement_interviews', 'drive_schedule']) {
      const res = await pool.query(
        `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = '${t}' ORDER BY ordinal_position`
      );
      console.log(`=== ${t} ===`, res.rows.map(r => `${r.column_name} (${r.data_type})`));
    }
  } catch (err) {
    console.error("Error:", err.message);
  } finally {
    await pool.end();
  }
}

main();


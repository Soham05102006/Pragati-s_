import { pool } from '../config/db.js';

async function main() {
  try {
    const sn = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'student_nominations'");
    console.log("student_nominations columns:", sn.rows);

    const dn = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'drive_nominations'");
    console.log("drive_nominations columns:", dn.rows);

    const pd = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'placement_drives'");
    console.log("placement_drives columns:", pd.rows);

    const snRows = await pool.query("SELECT * FROM student_nominations LIMIT 10");
    console.log("student_nominations sample:", snRows.rows);

    const dnRows = await pool.query("SELECT * FROM drive_nominations LIMIT 10");
    console.log("drive_nominations sample:", dnRows.rows);
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

main();

import { pool } from '../config/db.js';

async function check() {
  try {
    const snCols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'student_nominations'");
    console.log('student_nominations cols:', snCols.rows.map(r => r.column_name));

    const dnCols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'drive_nominations'");
    console.log('drive_nominations cols:', dnCols.rows.map(r => r.column_name));

    const pdCols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'placement_drives'");
    console.log('placement_drives cols:', pdCols.rows.map(r => r.column_name));

    const deRows = await pool.query("SELECT * FROM drive_eligibility");
    console.log('drive_eligibility rows:', deRows.rows);

    const dnRows = await pool.query("SELECT * FROM drive_nominations");
    console.log('drive_nominations rows:', dnRows.rows);
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

check();

import { pool } from '../config/db.js';

async function main() {
  try {
    const r = await pool.query(`
      SELECT 
        pd.id, 
        pd.company, 
        pd.role, 
        pd.package, 
        pd.drive_date, 
        pd.deadline,
        CASE 
          WHEN pd.status IN ('Active', 'Open', 'Upcoming') 
               AND pd.drive_date < CURRENT_DATE 
               AND NOT EXISTS (
                 SELECT 1 FROM interviews i 
                 WHERE i.drive_id = pd.id 
                   AND COALESCE(i.status, 'Scheduled') NOT IN ('Completed', 'Finished', 'Concluded')
               )
          THEN 'Completed'
          ELSE pd.status
        END AS status,
        pd.created_at,
        pd.updated_at,
        de.cgpa_cutoff,
        de.allowed_branches,
        COALESCE(ds.total_applied, 0) AS total_applied,
        COALESCE(ds.total_selected, 0) AS total_selected,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', ir.id,
                'name', ir.round_name,
                'round_name', ir.round_name,
                'description', ir.description,
                'round_order', ir.round_order,
                'order', ir.round_order
              ) ORDER BY ir.round_order ASC
            )
            FROM interview_rounds ir
            WHERE ir.drive_id = pd.id
          ),
          '[]'::json
        ) AS rounds
      FROM placement_drives pd
      LEFT JOIN drive_eligibility de ON pd.id = de.drive_id
      LEFT JOIN drive_statistics ds ON pd.id = ds.drive_id
      ORDER BY pd.drive_date DESC
    `);
    console.log("SUCCESS! Rows returned:", r.rows.length);
    console.log("Sample drive:", r.rows[0]);
  } catch (err) {
    console.error("Query Error:", err.message);
  } finally {
    await pool.end();
  }
}

main();


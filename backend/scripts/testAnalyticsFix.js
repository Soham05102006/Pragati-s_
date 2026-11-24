import { pool } from '../config/db.js';

async function test(collegeId) {
  const statsRes = await pool.query(
    `SELECT 
      COUNT(*)::int as total_students,
      COUNT(*) FILTER (WHERE placement_status = 'Placed')::int as total_placed,
      COALESCE(AVG(NULLIF(regexp_replace(package, '[^0-9.]', '', 'g'), '')::numeric), 0)::numeric(8,2) as average_package
     FROM students 
     WHERE college_id = $1`,
    [collegeId]
  );
  const stats = statsRes.rows[0];
  const placementRate = stats.total_students > 0 
    ? ((stats.total_placed / stats.total_students) * 100).toFixed(2) 
    : "0.00";

  const recRes = await pool.query(
    `SELECT placed_at as top_recruiter, COUNT(*) as count 
     FROM students 
     WHERE college_id = $1 AND placement_status = 'Placed' AND placed_at IS NOT NULL AND placed_at <> ''
     GROUP BY placed_at 
     ORDER BY count DESC, placed_at ASC 
     LIMIT 1`,
    [collegeId]
  );

  const drivesRes = await pool.query(
    "SELECT COUNT(*)::int as count FROM placement_drives WHERE status IN ('Active', 'Open', 'Upcoming')"
  );
  const compRes = await pool.query("SELECT COUNT(*)::int as count FROM companies");

  console.log('Analytics dynamic KPIs for college', collegeId);
  console.log({
    total_students: stats.total_students,
    total_placed: stats.total_placed,
    placement_rate: parseFloat(placementRate),
    average_package: parseFloat(stats.average_package),
    top_recruiter: recRes.rows[0]?.top_recruiter || 'N/A',
    active_drives: parseInt(drivesRes.rows[0]?.count || 0, 10),
    total_companies: parseInt(compRes.rows[0]?.count || 0, 10)
  });

  await pool.end();
}

test(2).catch(console.error);


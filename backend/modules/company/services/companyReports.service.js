import { pool } from '../../../config/db.js';

// Single stage definition used by the funnel AND the college table,
// so both always show matching numbers.
const stageCounts = (col) => `
  COUNT(*)::int AS "applied",
  COUNT(*) FILTER (WHERE LOWER(TRIM(${col})) IN ('tested','trained','selected'))::int AS "screened",
  COUNT(*) FILTER (WHERE LOWER(TRIM(${col})) IN ('trained','selected'))::int AS "trained",
  COUNT(*) FILTER (WHERE LOWER(TRIM(${col})) IN ('shortlisted','selected'))::int AS "shortlisted",
  COUNT(*) FILTER (WHERE LOWER(TRIM(${col})) = 'selected')::int AS "selected"
`;

const getReportsKPIs = async (companyId) => {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*)::int AS total_apps,
       COUNT(*) FILTER (WHERE LOWER(TRIM(stage)) = 'selected')::int AS selected,
       COUNT(DISTINCT drive_id)::int AS total_drives
     FROM student_drive_progress
     WHERE company_id = $1`,
    [companyId]
  );

  const { total_apps, selected, total_drives } = rows[0];

  const selectionRatio =
    total_apps > 0 ? Math.round((selected / total_apps) * 1000) / 10 : 0;

  const applicationRate =
    total_drives > 0 ? Math.round(total_apps / total_drives) : 0;

  // Time to hire = average days from application to selection.
  // NOTE: uses created_at and updated_at of student_drive_progress.
  // If the columns differ or there are no hires, this stays null (UI shows "—").
  let timeToHire = null;
  if (selected > 0) {
    try {
      const t = await pool.query(
        `SELECT AVG(EXTRACT(EPOCH FROM (updated_at - created_at)) / 86400) AS days
         FROM student_drive_progress
         WHERE company_id = $1 AND LOWER(TRIM(stage)) = 'selected'`,
        [companyId]
      );
      const days = parseFloat(t.rows[0].days);
      timeToHire = Number.isFinite(days) ? Math.round(days * 10) / 10 : null;
    } catch (err) {
      console.error('timeToHire query failed:', err.message);
    }
  }

  return {
    applicationRate,
    selectionRatio,
    timeToHire,
  };
};

const getReportsFunnel = async (companyId) => {
  const { rows } = await pool.query(
    `SELECT ${stageCounts('stage')}
     FROM student_drive_progress
     WHERE company_id = $1`,
    [companyId]
  );

  const { applied, screened, trained, shortlisted, selected } = rows[0];

  // % of previous stage that moved forward (clamped 0-100)
  const pctOf = (part, base) =>
    base > 0 ? Math.min(100, Math.round((part / base) * 100)) : 0;
  const dropOf = (part, base) => (base > 0 ? 100 - pctOf(part, base) : 0);

  return [
    { label: 'Applied',     count: applied,     pct: applied > 0 ? 100 : 0, drop: null,                          color: '#4F8EF7' },
    { label: 'Screened',    count: screened,    pct: pctOf(screened, applied),        drop: dropOf(screened, applied),        color: '#F5A623' },
    { label: 'Trained',     count: trained,     pct: pctOf(trained, screened),        drop: dropOf(trained, screened),        color: '#9B59B6' },
    { label: 'Shortlisted', count: shortlisted, pct: pctOf(shortlisted, trained),     drop: dropOf(shortlisted, trained),     color: '#1ABC9C' },
    { label: 'Selected',    count: selected,    pct: pctOf(selected, shortlisted),    drop: dropOf(selected, shortlisted),    color: '#2ECC71' },
  ];
};

const getReportsTrends = async (companyId) => {
  // Last 6 months, grouped by the month the candidate applied (created_at).
  // NOTE: needs a created_at column on student_drive_progress.
  try {
    const { rows } = await pool.query(
      `WITH months AS (
         SELECT generate_series(
           date_trunc('month', CURRENT_DATE) - INTERVAL '5 months',
           date_trunc('month', CURRENT_DATE),
           INTERVAL '1 month'
         ) AS m
       )
       SELECT
         to_char(months.m, 'Mon') AS month,
         COUNT(sdp.student_id)::int AS applications,
         COUNT(sdp.student_id) FILTER (
           WHERE LOWER(TRIM(sdp.stage)) IN ('shortlisted','selected')
         )::int AS shortlisted,
         COUNT(sdp.student_id) FILTER (
           WHERE LOWER(TRIM(sdp.stage)) = 'selected'
         )::int AS hired
       FROM months
       LEFT JOIN student_drive_progress sdp
         ON date_trunc('month', sdp.created_at) = months.m
        AND sdp.company_id = $1
       GROUP BY months.m
       ORDER BY months.m`,
      [companyId]
    );

    return {
      months: rows.map((r) => r.month),
      series: [
        { label: 'Applications', color: '#3B82F6', values: rows.map((r) => r.applications) },
        { label: 'Shortlisted',  color: '#F59E0B', values: rows.map((r) => r.shortlisted) },
        { label: 'Hired',        color: '#06B6D4', values: rows.map((r) => r.hired) },
      ],
    };
  } catch (err) {
    console.error('trends query failed:', err.message);
    // Empty = page shows "No monthly trend data available" (no fake data)
    return { months: [], series: [] };
  }
};

const getCollegePerformance = async (companyId) => {
  const query = `
    SELECT
      COALESCE(c.name, s.college, 'Unknown College') AS "college",
      ${stageCounts('sdp.stage')}
    FROM student_drive_progress sdp
    LEFT JOIN students s ON s.id = sdp.student_id
    LEFT JOIN colleges c ON c.id = s.college_id
    WHERE sdp.company_id = $1
    GROUP BY c.name, s.college
  `;
  const result = await pool.query(query, [companyId]);

  return result.rows.map((row) => {
    const rate =
      row.applied > 0 ? Math.round((row.selected / row.applied) * 1000) / 10 : 0;
    return { ...row, rate };
  });
};

export { getReportsKPIs, getReportsFunnel, getReportsTrends, getCollegePerformance };
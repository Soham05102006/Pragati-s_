import { pool } from '../../../config/db.js';

const getDashboardStats = async (companyId) => {
  const drivesRes = await pool.query(
    `SELECT COUNT(*) FROM recruitment_drives WHERE company_id = $1 AND status = 'active'`,
    [companyId]
  );
  const activeDrivesDb = parseInt(drivesRes.rows[0]?.count || 0, 10);

  const appsRes = await pool.query(
    `SELECT COUNT(*) FROM student_drive_progress WHERE company_id = $1`,
    [companyId]
  );
  const totalAppsDb = parseInt(appsRes.rows[0]?.count || 0, 10);

  let interviewsDb = 0;
  try {
    const interviewsRes = await pool.query(
      `SELECT COUNT(*)
       FROM interviews i
       JOIN student_drive_progress sdp ON sdp.id = i.application_id
       WHERE sdp.company_id = $1`,
      [companyId]
    );
    interviewsDb = parseInt(interviewsRes.rows[0]?.count || 0, 10);
  } catch {
    interviewsDb = 0;
  }

  const offersRes = await pool.query(
    `SELECT COUNT(*) FROM student_drive_progress
     WHERE company_id = $1 AND stage IN ('Offered', 'Selected', 'selected')`,
    [companyId]
  );
  const offersDb = parseInt(offersRes.rows[0]?.count || 0, 10);

  const hiringSuccessRate = totalAppsDb > 0
    ? Math.round((offersDb / totalAppsDb) * 100)
    : 0;

  return {
    activeDrives: activeDrivesDb,
    totalApplications: totalAppsDb,
    interviewsScheduled: interviewsDb,
    offersReleased: offersDb,
    hiringSuccessRate,
  };
};

const getDashboardFunnel = async (companyId) => {
  const result = await pool.query(
    `SELECT
       INITCAP(LOWER(TRIM(stage))) AS stage,
       COUNT(*)::int AS count
     FROM student_drive_progress
     WHERE company_id = $1
       AND NULLIF(TRIM(stage), '') IS NOT NULL
     GROUP BY LOWER(TRIM(stage))
     ORDER BY LOWER(TRIM(stage))`,
    [companyId]
  );

  return result.rows;
};

const getCollegeStats = async (companyId) => {
  const query = `
    SELECT
      COALESCE(c.name, 'Unassigned College') AS "collegeName",
      COUNT(*)::int AS "candidateCount"
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id OR s.user_id = sdp.student_id
    LEFT JOIN colleges c ON c.id = s.college_id
    WHERE sdp.company_id = $1
    GROUP BY c.name
    ORDER BY "candidateCount" DESC
  `;
  const result = await pool.query(query, [companyId]);
  return result.rows;
};

const getRecentActivities = async (companyId) => {
  const query = `
    SELECT
      sdp.stage AS "activity",
      COALESCE(s.name, s.full_name, 'Candidate') AS "candidateName",
      sdp.updated_at AS "time"
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id OR s.user_id = sdp.student_id
    WHERE sdp.company_id = $1
    ORDER BY sdp.updated_at DESC
    LIMIT 10
  `;
  const result = await pool.query(query, [companyId]);

  return result.rows.map((row) => {
    let actMessage = 'Candidate applied';
    if (row.activity === 'tested') actMessage = 'Assessment completed';
    else if (row.activity === 'trained') actMessage = 'Training completed';
    else if (row.activity === 'selected' || row.activity === 'Selected' || row.activity === 'Offered') {
      actMessage = 'Candidate selected';
    }
    return {
      activity: actMessage,
      candidateName: row.candidateName,
      time: row.time,
    };
  });
};

export {
  getDashboardStats,
  getDashboardFunnel,
  getCollegeStats,
  getRecentActivities,
};

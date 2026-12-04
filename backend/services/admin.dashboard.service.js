import { pool } from '../config/db.js';

const getStats = async () => {
  const [drives, students, companies, colleges, applications] = await Promise.all([
    pool.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE LOWER(COALESCE(status, '')) = 'active' AND COALESCE(frozen, false) = false)::int AS active FROM recruitment_drives"),
    pool.query("SELECT COUNT(*)::int AS count FROM users u FULL OUTER JOIN students s ON s.user_id = u.id WHERE u.role = 'student' OR (u.id IS NULL AND s.id IS NOT NULL)"),
    pool.query("SELECT COUNT(*) FROM companies"),
    pool.query("SELECT COUNT(*) FROM colleges"),
    pool.query("SELECT COUNT(*) FROM student_drive_progress"),
  ]);

  return {
    activeDrives: parseInt(drives.rows[0]?.active || 0),
    totalDrives: parseInt(drives.rows[0]?.total || 0),
    totalStudents: parseInt(students.rows[0]?.count || 0),
    totalCompanies: parseInt(companies.rows[0]?.count || 0),
    totalColleges: parseInt(colleges.rows[0]?.count || 0),
    totalApplications: parseInt(applications.rows[0]?.count || 0),
  };
};

const getFunnel = async () => {
  const result = await pool.query(`
    SELECT
      COALESCE(LOWER(current_stage), LOWER(stage), 'application') AS stage,
      COUNT(*)::int AS count
    FROM student_drive_progress
    GROUP BY 1
  `);

  const stageCounts = {};
  result.rows.forEach(r => {
    stageCounts[r.stage] = r.count;
  });

  const selected = stageCounts['selection'] || 0;
  const interviews = selected + (stageCounts['interviews'] || stageCounts['interview'] || 0);
  const shortlisted = interviews + (stageCounts['shortlist'] || stageCounts['shortlisted'] || 0);
  const training = shortlisted + (stageCounts['training'] || 0);
  const screening = training + (stageCounts['screening'] || stageCounts['screened'] || 0);
  const applied = screening + (stageCounts['application'] || stageCounts['applied'] || 0);

  return [
    { stage: 'Applied', count: applied, dropRate: 0 },
    { stage: 'Screened', count: screening, dropRate: applied > 0 ? Math.round(((applied - screening) / applied) * 100) : 0 },
    { stage: 'Shortlisted', count: shortlisted, dropRate: screening > 0 ? Math.round(((screening - shortlisted) / screening) * 100) : 0 },
    { stage: 'Interviewed', count: interviews, dropRate: shortlisted > 0 ? Math.round(((shortlisted - interviews) / shortlisted) * 100) : 0 },
    { stage: 'Selected', count: selected, dropRate: interviews > 0 ? Math.round(((interviews - selected) / interviews) * 100) : 0 },
  ];
};

const getCompanyStats = async () => {
  const result = await pool.query(`
    SELECT
      c.id,
      c.name,
      COUNT(DISTINCT sdp.id) FILTER (WHERE sdp.current_stage = 'selection' OR sdp.stage ILIKE 'select%')::int AS total_hired,
      COUNT(DISTINCT rd.id) FILTER (WHERE LOWER(COALESCE(rd.status, '')) = 'active' AND COALESCE(rd.frozen, false) = false)::int AS active_drives,
      COUNT(DISTINCT sdp.id)::int AS total_applicants
    FROM companies c
    LEFT JOIN recruitment_drives rd
      ON rd.company_id = c.id
    LEFT JOIN student_drive_progress sdp
      ON sdp.company_id = c.id
    GROUP BY c.id, c.name
    ORDER BY active_drives DESC, total_applicants DESC, total_hired DESC
  `);

  return result.rows.map(company => ({
    companyId: `cmp_${company.id}`,
    name: company.name,
    totalHired: parseInt(company.total_hired || 0),
    activeDrives: parseInt(company.active_drives || 0),
    totalApplicants: parseInt(company.total_applicants || 0),
  }));
};

const getCollegePerformance = async () => {
  const result = await pool.query(`
    SELECT
      col.id,
      col.name,
      COALESCE(st_count.count, 0)::int AS total_students,
      COUNT(sdp.id) FILTER (WHERE sdp.current_stage = 'selection' OR sdp.stage ILIKE 'select%')::int AS selected,
      COUNT(sdp.id)::int AS participants
    FROM colleges col
    LEFT JOIN (
      SELECT college_id, COUNT(*)::int as count
      FROM students
      GROUP BY college_id
    ) st_count ON st_count.college_id = col.id
    LEFT JOIN student_drive_progress sdp
      ON sdp.college_id = col.id
    GROUP BY col.id, col.name, st_count.count
  `);

  const colleges = result.rows.map(college => {
    const totalStudents = parseInt(college.total_students || 0);
    const selected = parseInt(college.selected || 0);
    const participants = parseInt(college.participants || 0);

    const selectionRate =
      totalStudents === 0
        ? 0
        : Number(((selected / totalStudents) * 100).toFixed(1));

    return {
      collegeId: `col_${college.id}`,
      name: college.name,
      totalStudents: Math.max(totalStudents, participants),
      selected,
      participants,
      selectionRate,
    };
  });

  colleges.sort((a, b) => b.totalStudents - a.totalStudents);
  return colleges;
};

const getActivityFeed = async () => {
  const result = await pool.query(`
    SELECT
      aal.id,
      aal.action,
      aal.target_type,
      aal.target_id,
      COALESCE(u.full_name, 'Admin User') AS performed_by,
      aal.created_at
    FROM admin_audit_log aal
    LEFT JOIN users u
      ON u.id = aal.admin_id
    ORDER BY aal.created_at DESC
    LIMIT 10
  `);

  return result.rows.map(log => ({
    logId: `log_${log.id}`,
    action: log.action,
    targetType: log.target_type,
    targetId: log.target_id,
    performedBy: log.performed_by,
    createdAt: log.created_at,
  }));
};

const getExtendedAnalytics = async (range = 'all') => {
  let trendsQuery;
  if (range === '7d' || range === '30d' || range === '90d') {
    const days = range === '7d' ? 6 : range === '30d' ? 29 : 89;
    trendsQuery = `
      WITH dates AS (
        SELECT
          to_char(d, 'YYYY-MM-DD') as period,
          to_char(d, 'Mon DD') as label
        FROM generate_series(
          CURRENT_DATE - INTERVAL '${days} days',
          CURRENT_DATE,
          INTERVAL '1 day'
        ) d
      ),
      drives_count AS (
        SELECT to_char(created_at, 'YYYY-MM-DD') as period, COUNT(*)::int as drives
        FROM recruitment_drives
        WHERE created_at >= CURRENT_DATE - INTERVAL '${days} days'
        GROUP BY 1
      ),
      apps_count AS (
        SELECT to_char(created_at, 'YYYY-MM-DD') as period, COUNT(*)::int as applications
        FROM student_drive_progress
        WHERE created_at >= CURRENT_DATE - INTERVAL '${days} days'
        GROUP BY 1
      ),
      students_count AS (
        SELECT to_char(created_at, 'YYYY-MM-DD') as period, COUNT(*)::int as registrations
        FROM users
        WHERE role = 'student' AND created_at >= CURRENT_DATE - INTERVAL '${days} days'
        GROUP BY 1
      )
      SELECT
        d.label as name,
        d.period as month,
        COALESCE(dc.drives, 0) as drives,
        COALESCE(ac.applications, 0) as applications,
        COALESCE(sc.registrations, 0) as candidates
      FROM dates d
      LEFT JOIN drives_count dc ON dc.period = d.period
      LEFT JOIN apps_count ac ON ac.period = d.period
      LEFT JOIN students_count sc ON sc.period = d.period
      ORDER BY d.period ASC
    `;
  } else if (range === '1y') {
    trendsQuery = `
      WITH months AS (
        SELECT
          to_char(d, 'YYYY-MM') as period,
          to_char(d, 'Mon YY') as label
        FROM generate_series(
          date_trunc('month', NOW() - INTERVAL '11 months'),
          date_trunc('month', NOW()),
          INTERVAL '1 month'
        ) d
      ),
      drives_count AS (
        SELECT to_char(created_at, 'YYYY-MM') as period, COUNT(*)::int as drives
        FROM recruitment_drives
        WHERE created_at >= date_trunc('month', NOW() - INTERVAL '11 months')
        GROUP BY 1
      ),
      apps_count AS (
        SELECT to_char(created_at, 'YYYY-MM') as period, COUNT(*)::int as applications
        FROM student_drive_progress
        WHERE created_at >= date_trunc('month', NOW() - INTERVAL '11 months')
        GROUP BY 1
      ),
      students_count AS (
        SELECT to_char(created_at, 'YYYY-MM') as period, COUNT(*)::int as registrations
        FROM users
        WHERE role = 'student' AND created_at >= date_trunc('month', NOW() - INTERVAL '11 months')
        GROUP BY 1
      )
      SELECT
        m.label as name,
        m.period as month,
        COALESCE(dc.drives, 0) as drives,
        COALESCE(ac.applications, 0) as applications,
        COALESCE(sc.registrations, 0) as candidates
      FROM months m
      LEFT JOIN drives_count dc ON dc.period = m.period
      LEFT JOIN apps_count ac ON ac.period = m.period
      LEFT JOIN students_count sc ON sc.period = m.period
      ORDER BY m.period ASC
    `;
  } else {
    // 'all'
    trendsQuery = `
      WITH bounds AS (
        SELECT COALESCE(
          LEAST(
            (SELECT MIN(created_at) FROM recruitment_drives),
            (SELECT MIN(created_at) FROM student_drive_progress),
            (SELECT MIN(created_at) FROM users WHERE role = 'student')
          ),
          NOW() - INTERVAL '5 months'
        ) as min_date
      ),
      months AS (
        SELECT
          to_char(d, 'YYYY-MM') as period,
          to_char(d, 'Mon YY') as label
        FROM bounds b,
        generate_series(
          date_trunc('month', LEAST(b.min_date, NOW() - INTERVAL '5 months')),
          date_trunc('month', NOW()),
          INTERVAL '1 month'
        ) d
      ),
      drives_count AS (
        SELECT to_char(created_at, 'YYYY-MM') as period, COUNT(*)::int as drives
        FROM recruitment_drives
        GROUP BY 1
      ),
      apps_count AS (
        SELECT to_char(created_at, 'YYYY-MM') as period, COUNT(*)::int as applications
        FROM student_drive_progress
        GROUP BY 1
      ),
      students_count AS (
        SELECT to_char(created_at, 'YYYY-MM') as period, COUNT(*)::int as registrations
        FROM users
        WHERE role = 'student'
        GROUP BY 1
      )
      SELECT
        m.label as name,
        m.period as month,
        COALESCE(dc.drives, 0) as drives,
        COALESCE(ac.applications, 0) as applications,
        COALESCE(sc.registrations, 0) as candidates
      FROM months m
      LEFT JOIN drives_count dc ON dc.period = m.period
      LEFT JOIN apps_count ac ON ac.period = m.period
      LEFT JOIN students_count sc ON sc.period = m.period
      ORDER BY m.period ASC
    `;
  }

  const [trendsRes, deptsRes, rolesRes, statusRes, skillsRes] = await Promise.all([
    pool.query(trendsQuery),
    // Department distribution from students
    pool.query(`
      SELECT
        COALESCE(department, 'General Engineering') as name,
        COUNT(*)::int as value
      FROM students
      GROUP BY 1
      ORDER BY 2 DESC
    `),
    // Stakeholder roles from users
    pool.query(`
      SELECT
        INITCAP(role) as name,
        COUNT(*)::int as value
      FROM users
      GROUP BY 1
      ORDER BY 2 DESC
    `),
    // Drive statuses
    pool.query(`
      SELECT
        INITCAP(status) as name,
        COUNT(*)::int as value
      FROM recruitment_drives
      GROUP BY 1
      ORDER BY 2 DESC
    `),
    // Top required skills across drives
    pool.query(`
      SELECT
        s.skill as name,
        COUNT(*)::int as value
      FROM (
        SELECT unnest(required_skills) as skill FROM recruitment_drives
        UNION ALL
        SELECT unnest(skills) as skill FROM students
      ) s
      WHERE s.skill IS NOT NULL AND s.skill <> ''
      GROUP BY 1
      ORDER BY 2 DESC
      LIMIT 8
    `),
  ]);

  return {
    trends: trendsRes.rows,
    departmentDistribution: deptsRes.rows,
    stakeholderDistribution: rolesRes.rows,
    driveStatusDistribution: statusRes.rows,
    topSkills: skillsRes.rows,
  };
};

export {
  getStats,
  getFunnel,
  getCompanyStats,
  getCollegePerformance,
  getActivityFeed,
  getExtendedAnalytics,
};

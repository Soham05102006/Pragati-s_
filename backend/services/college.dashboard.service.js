
import { pool } from '../config/db.js';
import { countDepartments } from '../models/college.department.models.js';
import { getNominationStatistics } from '../models/collegeNominationStatistics.model.js';
import { SQL_DRIVE_STATUS_CASE } from '../models/placementDriveModel.js';



// =======================
// DASHBOARD ACTIVITY HELPERS
// =======================

const ACTIVITY_LIMIT = 5;
const UPDATE_LIMIT = 5;
const SOURCE_FETCH_LIMIT = 5;

const toIso = (value) => {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const mergeByTimestamp = (items, limit) =>
  items
    .filter((item) => item && item.timestamp)
    .sort(
      (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
    )
    .slice(0, limit);

// Get college details using logged-in user ID.
export const getCollegeByUser = async (userId) => {
  const parsedId = parseInt(userId, 10);

  if (isNaN(parsedId)) return null;

  // Step 1: Prioritize matching authenticated user's auth_user_id against colleges.user_id.
  // This correctly resolves asymmetric Supabase auth mappings (e.g. User 229 -> College 113).
  // Strictly enforces u.role = 'college' to prevent cross-role ID collisions.
  const authMatch = await pool.query(
    `SELECT c.*
     FROM colleges c
     JOIN users u ON c.user_id::text = u.auth_user_id::text
     WHERE u.id = $1
       AND u.role = 'college'`,
    [parsedId]
  );

  // Ambiguous multiple colleges matching auth identity (e.g. Colleges 96 & 97 sharing user_id): fail closed
  if (authMatch.rows.length > 1) {
    console.error(
      `[SECURITY] Ambiguous college identity: User ${parsedId} resolved to ${authMatch.rows.length} colleges: [${authMatch.rows.map(r => r.id).join(', ')}]. Failing closed.`
    );
    return null;
  }

  if (authMatch.rows.length === 1) {
    return authMatch.rows[0];
  }

  // Step 2: Fallback to direct c.user_id = u.id ONLY if Step 1 returned 0 rows (for unified seed colleges).
  // Strictly enforces u.role = 'college' to ensure non-college accounts never resolve.
  const directMatch = await pool.query(
    `SELECT c.*
     FROM colleges c
     JOIN users u ON c.user_id = u.id
     WHERE u.id = $1
       AND u.role = 'college'`,
    [parsedId]
  );

  if (directMatch.rows.length > 1) {
    console.error(
      `[SECURITY] Ambiguous college identity in direct match: User ${parsedId} resolved to ${directMatch.rows.length} colleges: [${directMatch.rows.map(r => r.id).join(', ')}]. Failing closed.`
    );
    return null;
  }

  if (directMatch.rows.length === 1) {
    return directMatch.rows[0];
  }

  // Zero matches or non-college role: fail closed (unsafe fallback eliminated)
  return null;
};

// Get college-specific department count.
// Uses the same department configuration logic as the Departments page.
export const getCollegeDepartmentsCount = async (college) => {
  if (!college || !college.id) return 0;

  return await countDepartments({
    collegeId: college.id,
  });
};

// Get college-scoped active placement drives.
export const getCollegeActiveDrivesCount = async (collegeId) => {
  if (!collegeId) return 0;

  const drivesResult = await pool.query(
    `
    SELECT COUNT(DISTINCT pd.id)::int AS count
    FROM placement_drives pd
    LEFT JOIN drive_nominations dn
      ON dn.drive_id = pd.id
    LEFT JOIN students s
      ON s.id = dn.student_id
      AND s.college_id = $1
    LEFT JOIN drive_eligibility de
      ON de.drive_id = pd.id
    WHERE (${SQL_DRIVE_STATUS_CASE}) IN ('Active', 'Open', 'Upcoming')
      AND (
        pd.college_id = $1
        OR s.college_id = $1
        OR EXISTS (
          SELECT 1
          FROM students s2
          WHERE s2.college_id = $1
            AND s2.department IS NOT NULL
            AND (
              s2.department = ANY(de.allowed_branches)
              OR s2.department ILIKE ANY(
                SELECT '%' || b || '%'
                FROM unnest(de.allowed_branches) b
              )
              OR (
                s2.department = 'Information Technology'
                AND 'IT' = ANY(de.allowed_branches)
              )
              OR (
                s2.department = 'Computer Science'
                AND 'CSE' = ANY(de.allowed_branches)
              )
            )
        )
        OR EXISTS (
          SELECT 1
          FROM departments dept
          WHERE (
            dept.college_id = $1
            OR dept.id IN (
              SELECT department_id
              FROM students
              WHERE college_id = $1
                AND department_id IS NOT NULL
            )
          )
          AND (
            dept.name = ANY(de.allowed_branches)
            OR dept.code = ANY(de.allowed_branches)
            OR dept.name ILIKE ANY(
              SELECT '%' || b || '%'
              FROM unnest(de.allowed_branches) b
            )
          )
        )
      )
    `,
    [collegeId]
  );

  return parseInt(drivesResult.rows[0]?.count || 0, 10);
};

// Get college-scoped recruiting companies count.
export const getCollegeCompaniesCount = async (collegeId) => {
  if (!collegeId) return 0;

  const compResult = await pool.query(
    `
    SELECT COUNT(DISTINCT company_name)::int AS count
    FROM (
      SELECT TRIM(placed_at) AS company_name
      FROM students
      WHERE college_id = $1
        AND placement_status = 'Placed'
        AND placed_at IS NOT NULL
        AND TRIM(placed_at) <> ''

      UNION

      SELECT TRIM(company_name) AS company_name
      FROM student_nominations
      WHERE college_id = $1
        AND company_name IS NOT NULL
        AND TRIM(company_name) <> ''

      UNION

      SELECT TRIM(company_name) AS company_name
      FROM shortlisted_students
      WHERE college_id = $1
        AND company_name IS NOT NULL
        AND TRIM(company_name) <> ''

      UNION

      SELECT TRIM(pd.company) AS company_name
      FROM placement_drives pd
      LEFT JOIN drive_nominations dn
        ON dn.drive_id = pd.id
      LEFT JOIN students s
        ON s.id = dn.student_id
        AND s.college_id = $1
      LEFT JOIN drive_eligibility de
        ON de.drive_id = pd.id
      WHERE pd.status IN ('Active', 'Open', 'Upcoming')
        AND pd.company IS NOT NULL
        AND TRIM(pd.company) <> ''
        AND (
          pd.college_id = $1
          OR s.college_id = $1
          OR EXISTS (
            SELECT 1
            FROM students s2
            WHERE s2.college_id = $1
              AND s2.department IS NOT NULL
              AND (
                s2.department = ANY(de.allowed_branches)
                OR s2.department ILIKE ANY(
                  SELECT '%' || b || '%'
                  FROM unnest(de.allowed_branches) b
                )
                OR (
                  s2.department = 'Information Technology'
                  AND 'IT' = ANY(de.allowed_branches)
                )
                OR (
                  s2.department = 'Computer Science'
                  AND 'CSE' = ANY(de.allowed_branches)
                )
              )
          )
          OR EXISTS (
            SELECT 1
            FROM departments dept
            WHERE (
              dept.college_id = $1
              OR dept.id IN (
                SELECT department_id
                FROM students
                WHERE college_id = $1
                  AND department_id IS NOT NULL
              )
            )
            AND (
              dept.name = ANY(de.allowed_branches)
              OR dept.code = ANY(de.allowed_branches)
              OR dept.name ILIKE ANY(
                SELECT '%' || b || '%'
                FROM unnest(de.allowed_branches) b
              )
            )
          )
        )
    ) sub
    `,
    [collegeId]
  );

  return parseInt(compResult.rows[0]?.count || 0, 10);
};

// Shared directory counts.
export const getCompanyDirectoryCount = async () => {
  const result = await pool.query(
    'SELECT COUNT(*)::int AS count FROM companies'
  );

  return result.rows[0].count;
};

export const getJobPostingsCount = async () => {
  const result = await pool.query(
    'SELECT COUNT(*)::int AS count FROM job_postings'
  );

  return result.rows[0].count;
};

export const getActivePlacementDrivesCount = async () => {
  const result = await pool.query(`
    SELECT COUNT(DISTINCT pd.id)::int AS count
    FROM placement_drives pd
    WHERE (${SQL_DRIVE_STATUS_CASE}) IN ('Active', 'Open', 'Upcoming')
  `);

  return result.rows[0].count;
};

// DASHBOARD OVERVIEW
export const getDashboardOverview = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);

    if (!college) {
      return {
        success: true,
        data: {
          totalStudents: null,
          activeDrives: null,
          departments: null,
          placementRate: null,
          unavailable: true,
        },
      };
    }

    const studentsResult = await pool.query(
      'SELECT COUNT(*) AS count FROM students WHERE college_id = $1',
      [college.id]
    );

    const totalStudents = parseInt(
      studentsResult.rows[0].count,
      10
    );

    const departmentsCount =
      await getCollegeDepartmentsCount(college);

    const activeDrives =
      await getCollegeActiveDrivesCount(college.id);

    const placedResult = await pool.query(
      `SELECT COUNT(*) AS count
       FROM students
       WHERE college_id = $1
         AND placement_status = 'Placed'`,
      [college.id]
    );

    const totalPlaced = parseInt(
      placedResult.rows[0].count,
      10
    );

    const placementRate =
      totalStudents > 0
        ? Math.round((totalPlaced / totalStudents) * 100) + '%'
        : '0%';

    return {
      success: true,
      data: {
        totalStudents,
        activeDrives,
        departments: departmentsCount,
        placementRate,
      },
    };
  } catch (error) {
    console.error(error);
    throw new Error('Failed to fetch dashboard overview');
  }
};

// DASHBOARD STATS
export const getDashboardStats = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);

    if (!college) {
      return { success: true, data: [] };
    }

    const studentsResult = await pool.query(
      'SELECT COUNT(*) AS count FROM students WHERE college_id = $1',
      [college.id]
    );

    const totalStudents = parseInt(
      studentsResult.rows[0].count,
      10
    );

    const departmentsCount =
      await getCollegeDepartmentsCount(college);

    const [
      activeDrives,
      totalCompanies,
      jobPostings,
      placedResult,
      nominationStatistics,
      facultyResult,
      internshipsTableRes,
    ] = await Promise.all([
      getCollegeActiveDrivesCount(college.id),
      getCollegeCompaniesCount(college.id),
      getJobPostingsCount(),
      pool.query(
        `SELECT COUNT(*)::int AS count
         FROM students
         WHERE college_id = $1
           AND placement_status = 'Placed'`,
        [college.id]
      ),
      getNominationStatistics(college.id),
      pool.query(
        `SELECT
           CASE
             WHEN COALESCE(SUM(ds.total_faculty), 0) > 0 THEN SUM(ds.total_faculty)::int
             ELSE COUNT(DISTINCT NULLIF(TRIM(d.hod), ''))::int
           END AS count
         FROM departments d
         LEFT JOIN department_statistics ds ON ds.department_id = d.id
         WHERE COALESCE(d.is_active, TRUE) = TRUE
           AND (
             d.college_id = $1
             OR d.id IN (
               SELECT DISTINCT department_id
               FROM students
               WHERE college_id = $1 AND department_id IS NOT NULL
             )
             OR d.name IN (
               SELECT DISTINCT department
               FROM students
               WHERE college_id = $1 AND department IS NOT NULL
             )
           )`,
        [college.id]
      ),
      pool.query(`SELECT to_regclass('public.internships') AS tbl`),
    ]);

    const placements = placedResult.rows[0].count;
    const facultyCount = parseInt(facultyResult.rows[0]?.count || 0, 10);
    let internshipsStat = {
      id: 11,
      title: 'Internships',
      value: 'N/A',
      unavailable: true,
      message: 'Internship tracking is not configured in the database schema.',
    };
    if (internshipsTableRes.rows[0]?.tbl) {
      const colCheck = await pool.query(
        `SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'internships' AND column_name = 'college_id'
         LIMIT 1`
      );
      if (colCheck.rows.length > 0) {
        const intRes = await pool.query(
          `SELECT COUNT(*)::int AS count FROM internships WHERE college_id = $1`,
          [college.id]
        );
        internshipsStat = {
          id: 11,
          title: 'Internships',
          value: String(parseInt(intRes.rows[0]?.count || 0, 10)),
        };
      }
    }

    const placementRate =
      totalStudents > 0
        ? Math.round((placements / totalStudents) * 100) + '%'
        : '0%';

    // Month-over-month student registration change.
    const curMonthStudents = await pool.query(
      `SELECT COUNT(*)::int AS count
       FROM students
       WHERE college_id = $1
         AND created_at >= NOW() - INTERVAL '30 days'`,
      [college.id]
    );

    const prevMonthStudents = await pool.query(
      `SELECT COUNT(*)::int AS count
       FROM students
       WHERE college_id = $1
         AND created_at >= NOW() - INTERVAL '60 days'
         AND created_at < NOW() - INTERVAL '30 days'`,
      [college.id]
    );

    const curCount = curMonthStudents.rows[0]?.count || 0;
    const prevCount = prevMonthStudents.rows[0]?.count || 0;

    let studentsChange = null;
    let studentsTrend = null;

    if (prevCount > 0) {
      const diff = Math.round(
        ((curCount - prevCount) / prevCount) * 100
      );

      studentsChange =
        (diff >= 0 ? '+' : '') + diff + '%';

      studentsTrend =
        diff > 0 ? 'up' : diff < 0 ? 'down' : 'neutral';
    }

    const stats = [
      {
        id: 1,
        title: 'Total Students',
        value: totalStudents.toLocaleString(),
        change: studentsChange,
        trend: studentsTrend,
      },
      {
        id: 2,
        title: 'Placements',
        value: placements.toLocaleString(),
      },
      {
        id: 3,
        title: 'Placement Rate',
        value: placementRate,
      },
      {
        id: 4,
        title: 'Departments',
        value: String(departmentsCount),
      },
      {
        id: 5,
        title: 'Active Drives',
        value: String(activeDrives),
      },
      {
        id: 6,
        title: 'Companies',
        value: String(totalCompanies),
      },
      {
        id: 7,
        title: 'Job Postings',
        value: String(jobPostings),
      },
      {
        id: 8,
        title: 'Nominations',
        value: String(nominationStatistics.total_nominated),
      },
      {
        id: 9,
        title: 'Shortlisted',
        value: String(nominationStatistics.total_shortlisted),
      },
      {
        id: 10,
        title: 'Faculty',
        value: String(facultyCount),
      },
      internshipsStat,
    ];

    return {
      success: true,
      data: stats,
    };
  } catch (error) {
    console.error(error);
    throw new Error('Failed to fetch dashboard stats');
  }
};

// DASHBOARD ACTIVITIES
export const getDashboardActivities = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);

    if (!college) {
      return { success: true, data: [] };
    }

    const recentStudents = await pool.query(
      `SELECT id, name, created_at
       FROM students
       WHERE college_id = $1
       ORDER BY created_at DESC
       LIMIT 5`,
      [college.id]
    );

    const activities = recentStudents.rows.map((student) => ({
      id: `student-${student.id}`,
      type: 'student_added',
      title: 'New Student Registration',
      description: `${student.name} has registered.`,
      timestamp: student.created_at,
    }));

    return {
      success: true,
      data: mergeByTimestamp(activities, ACTIVITY_LIMIT),
    };
  } catch (error) {
    console.error(error);
    throw new Error('Failed to fetch dashboard activities');
  }
};


// PLACEMENT ANALYTICS

/**
 * Important recent updates for the college dashboard (drives, shortlists, approvals, reports).
 */
export const getDashboardUpdates = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);
    if (!college) return { success: true, data: [] };

    const collegeId = college.id;

    const [
      upcomingDrives,
      openedDrives,
      shortlistGroups,
      approvedCompanies,
      reports,
      driveStatusChanges,
    ] = await Promise.all([
      pool.query(
        `SELECT id, company, role, status, drive_date, deadline, created_at, updated_at
         FROM placement_drives
         WHERE status IN ('Upcoming', 'Open', 'Active')
           AND drive_date >= CURRENT_DATE
         ORDER BY drive_date ASC, COALESCE(updated_at, created_at) DESC
         LIMIT $1`,
        [SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT id, company, role, status, drive_date, created_at, updated_at
         FROM placement_drives
         WHERE status IN ('Open', 'Active')
         ORDER BY COALESCE(updated_at, created_at) DESC
         LIMIT $1`,
        [SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT ss.company_name,
                COUNT(*)::int AS student_count,
                MAX(COALESCE(ss.shortlist_date, ss.created_at)) AS latest_at
         FROM shortlisted_students ss
         LEFT JOIN students s ON s.id = ss.student_id
         WHERE ss.college_id = $1
            OR (ss.college_id IS NULL AND s.college_id = $1)
         GROUP BY ss.company_name
         ORDER BY latest_at DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT id, name, status, verified_at, updated_at, created_at
         FROM companies
         WHERE LOWER(status) = 'approved'
         ORDER BY COALESCE(verified_at, updated_at, created_at) DESC
         LIMIT $1`,
        [SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT id, report_month, total_placed, placement_rate, created_at, updated_at
         FROM monthly_reports
         WHERE college_id = $1
         ORDER BY COALESCE(updated_at, created_at) DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT id, company, role, status, created_at, updated_at
         FROM placement_drives
         WHERE updated_at > created_at + INTERVAL '1 minute'
         ORDER BY updated_at DESC
         LIMIT $1`,
        [SOURCE_FETCH_LIMIT]
      ),
    ]);

    const updates = [];

    const seenDriveUpdateIds = new Set();

    for (const row of openedDrives.rows) {
      const key = `drive-${row.id}`;
      if (seenDriveUpdateIds.has(key)) continue;
      seenDriveUpdateIds.add(key);
      updates.push({
        id: `opened-drive-${row.id}`,
        type: 'drive_opened',
        title: 'Placement Drive Open',
        description: `${row.company} — ${row.role} is now open for nominations.`,
        timestamp: toIso(row.updated_at || row.created_at),
      });
    }

    for (const row of upcomingDrives.rows) {
      const key = `drive-${row.id}`;
      if (seenDriveUpdateIds.has(key)) continue;
      seenDriveUpdateIds.add(key);
      const driveDate = row.drive_date
        ? new Date(row.drive_date).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : 'TBA';
      updates.push({
        id: `upcoming-drive-${row.id}`,
        type: 'upcoming_drive',
        title: 'Upcoming Placement Drive',
        description: `${row.company} — ${row.role} starts on ${driveDate}.`,
        // Sort by when the drive record changed, not the future drive_date.
        timestamp: toIso(row.updated_at || row.created_at || row.drive_date),
      });
    }

    for (const row of driveStatusChanges.rows) {
      const key = `drive-${row.id}`;
      if (seenDriveUpdateIds.has(key)) continue;
      seenDriveUpdateIds.add(key);
      updates.push({
        id: `drive-status-${row.id}-${new Date(row.updated_at).getTime()}`,
        type: 'drive_status_changed',
        title: 'Drive Status Updated',
        description: `${row.company} — ${row.role} status changed to ${row.status}.`,
        timestamp: toIso(row.updated_at),
      });
    }

    for (const row of shortlistGroups.rows) {
      const count = row.student_count;
      updates.push({
        id: `shortlist-group-${row.company_name}-${new Date(row.latest_at).getTime()}`,
        type: 'students_shortlisted',
        title: 'Students Shortlisted',
        description: `${row.company_name} shortlisted ${count} student${count === 1 ? '' : 's'}.`,
        timestamp: toIso(row.latest_at),
      });
    }

    for (const row of approvedCompanies.rows) {
      updates.push({
        id: `company-approved-${row.id}`,
        type: 'company_approved',
        title: 'Company Registration Approved',
        description: `${row.name} was approved as a recruiting company.`,
        timestamp: toIso(row.verified_at || row.updated_at || row.created_at),
      });
    }

    for (const row of reports.rows) {
      updates.push({
        id: `monthly-report-${row.id}`,
        type: 'placement_report',
        title: 'Placement Report Uploaded',
        description: `Report for ${row.report_month}: ${row.total_placed ?? 0} placed (${row.placement_rate ?? 0}% rate).`,
        timestamp: toIso(row.updated_at || row.created_at),
      });
    }

    return {
      success: true,
      data: mergeByTimestamp(updates, UPDATE_LIMIT),
    };
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch dashboard updates");
  }
};


export const getPlacementAnalytics = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);

    if (!college) {
      return {
        success: true,
        data: {
          totalPlacements: 0,
          averagePackage: 0,
          topRecruiters: [],
          placementTrends: [],
        },
      };
    }

    const deptPlacements = await pool.query(
      `
      SELECT
        COALESCE(department, 'General') AS name,
        COUNT(*)::int AS placements
      FROM students
      WHERE college_id = $1
        AND placement_status = 'Placed'
      GROUP BY department
      ORDER BY placements DESC
      `,
      [college.id]
    );

    const placementTrends =
      deptPlacements.rows.length > 0
        ? deptPlacements.rows
        : [];

    const totalPlacements = placementTrends.reduce(
      (sum, item) => sum + item.placements,
      0
    );

    const pkgRes = await pool.query(
      `
      SELECT
        COALESCE(
          AVG(
            NULLIF(
              (regexp_match(COALESCE(package, ''), '([0-9]+(?:\.[0-9]+)?)'))[1],
              ''
            )::numeric
          ),
          0
        )::numeric(8,2) AS avg_pkg
      FROM students
      WHERE college_id = $1
        AND placement_status = 'Placed'
      `,
      [college.id]
    );

    const averagePackage = parseFloat(
      pkgRes.rows[0]?.avg_pkg || 0
    );

    const recRes = await pool.query(
      `
      SELECT placed_at, COUNT(*)::int AS count
      FROM students
      WHERE college_id = $1
        AND placement_status = 'Placed'
        AND placed_at IS NOT NULL
        AND placed_at <> ''
      GROUP BY placed_at
      ORDER BY count DESC
      LIMIT 3
      `,
      [college.id]
    );

    const topRecruiters = recRes.rows.map(
      (row) => row.placed_at
    );

    return {
      success: true,
      data: {
        totalPlacements,
        averagePackage,
        topRecruiters,
        placementTrends,
      },
    };
  } catch (error) {
    console.error(error);
    throw new Error('Failed to fetch placement analytics');
  }
};

// REVENUE ANALYTICS
export const getRevenueAnalytics = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);

    const revenueData = {
      monthlyRevenue: [],
      unavailable: true,
      message: 'Revenue metrics are not tracked for this institution.',
    };

    return {
      success: true,
      data: revenueData,
    };
  } catch (error) {
    console.error(error);
    throw new Error('Failed to fetch revenue analytics');
  }
};

// ADMISSIONS ANALYTICS
export const getAdmissionsAnalytics = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);

    let admissionsTrend = [];
    let totalAdmissions = 0;

    if (college?.id) {
      const dbTrendResult = await pool.query(
        `
        SELECT
          TO_CHAR(created_at, 'Mon') AS month,
          EXTRACT(MONTH FROM created_at) AS month_num,
          COUNT(*)::int AS admissions
        FROM students
        WHERE college_id = $1
          AND created_at >= NOW() - INTERVAL '6 months'
        GROUP BY
          TO_CHAR(created_at, 'Mon'),
          EXTRACT(MONTH FROM created_at)
        ORDER BY month_num ASC
        `,
        [college.id]
      );

      if (dbTrendResult.rows.length > 0) {
        admissionsTrend = dbTrendResult.rows.map((row) => ({
          month: row.month,
          admissions: row.admissions,
        }));

        totalAdmissions = admissionsTrend.reduce(
          (sum, item) => sum + item.admissions,
          0
        );
      }
    }

    const admissionsData = {
      totalAdmissions,
      admissionsTrend,
    };

    return {
      success: true,
      data: admissionsData,
    };
  } catch (error) {
    console.error(error);
    throw new Error('Failed to fetch admissions analytics');
  }
};



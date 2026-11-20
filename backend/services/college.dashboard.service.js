
import { pool } from '../config/db.js';
import { countDepartments } from '../models/college.department.models.js';
import { getNominationStatistics } from '../models/collegeNominationStatistics.model.js';
import { SQL_DRIVE_STATUS_CASE } from '../models/placementDriveModel.js';

// Get college details using logged-in user ID.
const getCollegeByUser = async (userId) => {
  const parsedId = parseInt(userId, 10);

  if (isNaN(parsedId)) return null;

  const result = await pool.query(
    `SELECT *
     FROM colleges
     WHERE user_id = $1
        OR user_id IN (
          SELECT auth_user_id FROM users WHERE id = $1
        )
     LIMIT 1`,
    [parsedId]
  );

  return result.rows[0] || null;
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
    WHERE pd.status IN ('Active', 'Open', 'Upcoming')
      AND (
        s.college_id = $1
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
          s.college_id = $1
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
      await getActivePlacementDrivesCount();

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
    ] = await Promise.all([
      getActivePlacementDrivesCount(),
      getCompanyDirectoryCount(),
      getJobPostingsCount(),
      pool.query(
        `SELECT COUNT(*)::int AS count
         FROM students
         WHERE college_id = $1
           AND placement_status = 'Placed'`,
        [college.id]
      ),
      getNominationStatistics(college.id),
    ]);

    const placements = placedResult.rows[0].count;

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
      data: activities,
    };
  } catch (error) {
    console.error(error);
    throw new Error('Failed to fetch dashboard activities');
  }
};

// PLACEMENT ANALYTICS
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
              regexp_replace(package, '[^0-9.]', '', 'g'),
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



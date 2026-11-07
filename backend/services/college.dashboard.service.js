import { pool } from '../config/db.js';

// Helper to get college details by user_id
const getCollegeByUser = async (userId) => {
  try {
    const parsedId = parseInt(userId, 10);
    if (isNaN(parsedId)) return null;
    const result = await pool.query('SELECT * FROM colleges WHERE user_id = $1', [parsedId]);
    return result.rows[0];
  } catch (err) {
    console.error("getCollegeByUser error:", err.message);
    return null;
  }
};

// Helper to get college-scoped department count with strict tenant isolation
export const getCollegeDepartmentsCount = async (college) => {
  if (!college || !college.id) return 0;

  // 1. Check college profile's explicitly configured departments array
  if (Array.isArray(college.departments) && college.departments.length > 0) {
    return college.departments.length;
  }

  // 2. Query distinct departments enrolled under this specific college
  // Database errors must propagate to prevent masking DB outages as zero-department colleges
  const studentDeptsResult = await pool.query(
    "SELECT count(DISTINCT department) as count FROM students WHERE college_id = $1 AND department IS NOT NULL AND TRIM(department) <> ''",
    [college.id]
  );
  const studentDepts = parseInt(studentDeptsResult.rows[0]?.count || 0, 10);
  if (studentDepts > 0) return studentDepts;

  // 3. Strict tenant isolation: never fall back to global system departments; return 0 for unconfigured colleges
  return 0;
};

export const getDashboardOverview = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);
    if (!college) return { success: true, data: { totalStudents: 0, activeDrives: 0, departments: 0, placementRate: "0%" } };

    const studentsResult = await pool.query('SELECT count(*) as count FROM students WHERE college_id = $1', [college.id]);
    const totalStudents = parseInt(studentsResult.rows[0].count, 10);
    
    // College-scoped department count
    const departmentsCount = await getCollegeDepartmentsCount(college);
    
    // Query active drives from placement_drives table
    const drivesResult = await pool.query("SELECT count(*) as count FROM placement_drives WHERE status IN ('Active', 'Open', 'Upcoming')");
    const activeDrives = parseInt(drivesResult.rows[0].count, 10);

    // Placement Rate: number of students placed / total students
    const placedResult = await pool.query("SELECT count(*) as count FROM students WHERE college_id = $1 AND placement_status = 'Placed'", [college.id]);
    const totalPlaced = parseInt(placedResult.rows[0].count, 10);
    const placementRate = totalStudents > 0 ? Math.round((totalPlaced / totalStudents) * 100) + "%" : "0%";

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
    throw new Error("Failed to fetch dashboard overview");
  }
};

export const getDashboardStats = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);
    if (!college) return { success: true, data: [] };

    const studentsResult = await pool.query('SELECT count(*) as count FROM students WHERE college_id = $1', [college.id]);
    const totalStudents = parseInt(studentsResult.rows[0].count, 10);

    // College-scoped department count
    const departmentsCount = await getCollegeDepartmentsCount(college);

    const drivesResult = await pool.query("SELECT count(*) as count FROM placement_drives WHERE status IN ('Active', 'Open', 'Upcoming')");
    const activeDrives = parseInt(drivesResult.rows[0].count, 10);

    const companiesResult = await pool.query('SELECT count(*) as count FROM companies');
    const totalCompanies = parseInt(companiesResult.rows[0].count, 10);

    const placedResult = await pool.query("SELECT count(*) as count FROM students WHERE college_id = $1 AND placement_status = 'Placed'", [college.id]);
    const placements = parseInt(placedResult.rows[0].count, 10);
    const placementRate = totalStudents > 0 ? Math.round((placements / totalStudents) * 100) + "%" : "0%";

    // Real month-over-month student registration change
    const curMonthStudents = await pool.query(
      "SELECT count(*)::int as count FROM students WHERE college_id = $1 AND created_at >= NOW() - INTERVAL '30 days'",
      [college.id]
    );
    const prevMonthStudents = await pool.query(
      "SELECT count(*)::int as count FROM students WHERE college_id = $1 AND created_at >= NOW() - INTERVAL '60 days' AND created_at < NOW() - INTERVAL '30 days'",
      [college.id]
    );
    const curCount = curMonthStudents.rows[0]?.count || 0;
    const prevCount = prevMonthStudents.rows[0]?.count || 0;
    let studentsChange = "0%";
    let studentsTrend = "neutral";
    if (prevCount > 0) {
      const diff = Math.round(((curCount - prevCount) / prevCount) * 100);
      studentsChange = (diff >= 0 ? "+" : "") + diff + "%";
      studentsTrend = diff > 0 ? "up" : diff < 0 ? "down" : "neutral";
    }

    // Faculty: real count of HODs/instructors for the college's departments
    const facultyCountRes = await pool.query(
      `SELECT COUNT(DISTINCT d.hod)::int as count 
       FROM departments d
       WHERE d.hod IS NOT NULL AND d.hod <> ''
         AND (
           d.id IN (SELECT DISTINCT department_id FROM students WHERE college_id = $1 AND department_id IS NOT NULL)
           OR d.name IN (SELECT DISTINCT department FROM students WHERE college_id = $1 AND department IS NOT NULL)
         )`,
      [college.id]
    );
    const facultyCount = facultyCountRes.rows[0]?.count || 0;

    const stats = [
      { id: 1, title: "Total Students", value: totalStudents.toLocaleString(), change: studentsChange, trend: studentsTrend },
      { id: 2, title: "Active Drives", value: activeDrives.toString(), change: "0%", trend: "neutral" },
      { id: 3, title: "Companies", value: totalCompanies.toString(), change: "0%", trend: "neutral" },
      { id: 4, title: "Placements", value: placements.toLocaleString(), change: "0%", trend: "neutral" },
      { id: 5, title: "Faculty", value: facultyCount.toString(), change: "0%", trend: "neutral" },
      { id: 6, title: "Departments", value: departmentsCount, change: "0%", trend: "neutral" },
      { id: 7, title: "Internships", value: "0", change: "0%", trend: "neutral" },
      { id: 8, title: "Placement Rate", value: placementRate, change: "0%", trend: "neutral" }
    ];

    return {
      success: true,
      data: stats,
    };
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch dashboard stats");
  }
};

export const getDashboardActivities = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);
    if (!college) return { success: true, data: [] };
    
    // Fetch recently added students
    const recentStudents = await pool.query(
      'SELECT name, created_at FROM students WHERE college_id = $1 ORDER BY created_at DESC LIMIT 5',
      [college.id]
    );

    const activities = recentStudents.rows.map(student => ({
      id: Math.random().toString(36).substr(2, 9),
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
    throw new Error("Failed to fetch dashboard activities");
  }
};

export const getPlacementAnalytics = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);
    if (!college) {
      return {
        success: true,
        data: { totalPlacements: 0, averagePackage: 0, topRecruiters: [], placementTrends: [] },
      };
    }

    const deptPlacements = await pool.query(`
      SELECT 
        COALESCE(department, 'General') as name,
        COUNT(*)::int as placements
      FROM students
      WHERE college_id = $1 AND placement_status = 'Placed'
      GROUP BY department
      ORDER BY placements DESC
    `, [college.id]);

    const placementTrends = deptPlacements.rows.length > 0
      ? deptPlacements.rows
      : [];

    const totalPlacements = placementTrends.reduce((sum, item) => sum + item.placements, 0);

    const pkgRes = await pool.query(`
      SELECT COALESCE(AVG(NULLIF(regexp_replace(package, '[^0-9.]', '', 'g'), '')::numeric), 0)::numeric(8,2) as avg_pkg
      FROM students
      WHERE college_id = $1 AND placement_status = 'Placed'
    `, [college.id]);
    const averagePackage = parseFloat(pkgRes.rows[0]?.avg_pkg || 0);

    const recRes = await pool.query(`
      SELECT placed_at, COUNT(*)::int as count
      FROM students
      WHERE college_id = $1 AND placement_status = 'Placed' AND placed_at IS NOT NULL AND placed_at <> ''
      GROUP BY placed_at
      ORDER BY count DESC
      LIMIT 3
    `, [college.id]);
    const topRecruiters = recRes.rows.map(r => r.placed_at);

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
    throw new Error("Failed to fetch placement analytics");
  }
};

export const getRevenueAnalytics = async (userId) => {
  try {
    const monthlyRevenue = [
      { month: "Jan", revenue: 45000 },
      { month: "Feb", revenue: 52000 },
      { month: "Mar", revenue: 48000 },
      { month: "Apr", revenue: 61000 },
      { month: "May", revenue: 59000 },
      { month: "Jun", revenue: 75000 },
    ];
    const totalRevenue = monthlyRevenue.reduce((sum, item) => sum + item.revenue, 0);

    const revenueData = {
      totalRevenue,
      monthlyRevenue,
      revenueGrowth: 15,
    };
    return {
      success: true,
      data: revenueData,
    };
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch revenue analytics");
  }
};

export const getAdmissionsAnalytics = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);
    let admissionsTrend = [];
    let totalAdmissions = 0;

    if (college?.id) {
      // Query actual admissions by month from students table for this college
      const dbTrendResult = await pool.query(`
        SELECT 
          TO_CHAR(created_at, 'Mon') AS month,
          EXTRACT(MONTH FROM created_at) AS month_num,
          COUNT(*)::int AS admissions
        FROM students
        WHERE college_id = $1 AND created_at >= NOW() - INTERVAL '6 months'
        GROUP BY TO_CHAR(created_at, 'Mon'), EXTRACT(MONTH FROM created_at)
        ORDER BY month_num ASC
      `, [college.id]);

      if (dbTrendResult.rows.length > 0) {
        admissionsTrend = dbTrendResult.rows.map(r => ({ month: r.month, admissions: r.admissions }));
        totalAdmissions = admissionsTrend.reduce((sum, item) => sum + item.admissions, 0);
      }
    }

    const admissionsData = {
      totalAdmissions,
      admissionsTrend,
      conversionRate: totalAdmissions > 0 ? 85 : 0,
    };
    return {
      success: true,
      data: admissionsData,
    };
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch admissions analytics");
  }
};

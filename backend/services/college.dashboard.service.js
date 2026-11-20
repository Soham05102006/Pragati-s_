import { pool } from '../config/db.js';
import { getNominationStatistics } from '../models/collegeNominationStatistics.model.js';
import { SQL_DRIVE_STATUS_CASE } from '../models/placementDriveModel.js';

// Helper to get college details by user_id
const getCollegeByUser = async (userId) => {
  const parsedId = parseInt(userId, 10);
  if (isNaN(parsedId)) return null;
  const result = await pool.query(
    `SELECT * FROM colleges 
     WHERE user_id = $1 OR user_id IN (SELECT auth_user_id FROM users WHERE id = $1)
     LIMIT 1`,
    [parsedId]
  );
  return result.rows[0] || null;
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

// Helper to query college-scoped active placement drives with strict tenant isolation
export const getCollegeActiveDrivesCount = async (collegeId) => {
  if (!collegeId) return 0;
  const drivesResult = await pool.query(`
    SELECT COUNT(DISTINCT pd.id)::int as count
    FROM placement_drives pd
    LEFT JOIN drive_nominations dn ON dn.drive_id = pd.id
    LEFT JOIN students s ON s.id = dn.student_id AND s.college_id = $1
    LEFT JOIN drive_eligibility de ON de.drive_id = pd.id
    WHERE pd.status IN ('Active', 'Open', 'Upcoming')
      AND (
        s.college_id = $1
        OR EXISTS (
          SELECT 1 FROM students s2 
          WHERE s2.college_id = $1 
            AND s2.department IS NOT NULL
            AND (
              s2.department = ANY(de.allowed_branches) 
              OR s2.department ILIKE ANY(SELECT '%' || b || '%' FROM unnest(de.allowed_branches) b)
              OR (s2.department = 'Information Technology' AND 'IT' = ANY(de.allowed_branches))
              OR (s2.department = 'Computer Science' AND 'CSE' = ANY(de.allowed_branches))
            )
        )
        OR EXISTS (
          SELECT 1 FROM departments dept
          WHERE (dept.college_id = $1 OR dept.id IN (SELECT department_id FROM students WHERE college_id = $1 AND department_id IS NOT NULL))
            AND (
              dept.name = ANY(de.allowed_branches) 
              OR dept.code = ANY(de.allowed_branches)
              OR dept.name ILIKE ANY(SELECT '%' || b || '%' FROM unnest(de.allowed_branches) b)
            )
        )
      )
  `, [collegeId]);
  return parseInt(drivesResult.rows[0]?.count || 0, 10);
};

// Helper to query college-scoped distinct recruiting companies with strict tenant isolation
export const getCollegeCompaniesCount = async (collegeId) => {
  if (!collegeId) return 0;
  const compResult = await pool.query(`
    SELECT COUNT(DISTINCT company_name)::int as count FROM (
      -- Placed students
      SELECT TRIM(placed_at) as company_name 
      FROM students 
      WHERE college_id = $1 AND placement_status = 'Placed' AND placed_at IS NOT NULL AND TRIM(placed_at) <> ''
      UNION
      -- Student nominations
      SELECT TRIM(company_name) as company_name 
      FROM student_nominations 
      WHERE college_id = $1 AND company_name IS NOT NULL AND TRIM(company_name) <> ''
      UNION
      -- Shortlisted students
      SELECT TRIM(company_name) as company_name 
      FROM shortlisted_students 
      WHERE college_id = $1 AND company_name IS NOT NULL AND TRIM(company_name) <> ''
      UNION
      -- Companies with active drives eligible or nominated for this college
      SELECT TRIM(pd.company) as company_name
      FROM placement_drives pd
      LEFT JOIN drive_nominations dn ON dn.drive_id = pd.id
      LEFT JOIN students s ON s.id = dn.student_id AND s.college_id = $1
      LEFT JOIN drive_eligibility de ON de.drive_id = pd.id
      WHERE pd.status IN ('Active', 'Open', 'Upcoming')
        AND pd.company IS NOT NULL AND TRIM(pd.company) <> ''
        AND (
          s.college_id = $1
          OR EXISTS (
            SELECT 1 FROM students s2 
            WHERE s2.college_id = $1 
              AND s2.department IS NOT NULL
              AND (
                s2.department = ANY(de.allowed_branches) 
                OR s2.department ILIKE ANY(SELECT '%' || b || '%' FROM unnest(de.allowed_branches) b)
                OR (s2.department = 'Information Technology' AND 'IT' = ANY(de.allowed_branches))
                OR (s2.department = 'Computer Science' AND 'CSE' = ANY(de.allowed_branches))
              )
          )
          OR EXISTS (
            SELECT 1 FROM departments dept
            WHERE (dept.college_id = $1 OR dept.id IN (SELECT department_id FROM students WHERE college_id = $1 AND department_id IS NOT NULL))
              AND (
                dept.name = ANY(de.allowed_branches) 
                OR dept.code = ANY(de.allowed_branches)
                OR dept.name ILIKE ANY(SELECT '%' || b || '%' FROM unnest(de.allowed_branches) b)
              )
          )
        )
    ) sub
  `, [collegeId]);
  return parseInt(compResult.rows[0]?.count || 0, 10);
};

// These shared directory counts mirror the records exposed by the College pages.
export const getCompanyDirectoryCount = async () => {
  const result = await pool.query('SELECT COUNT(*)::int AS count FROM companies');
  return result.rows[0].count;
};

export const getJobPostingsCount = async () => {
  const result = await pool.query('SELECT COUNT(*)::int AS count FROM job_postings');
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

    const studentsResult = await pool.query('SELECT count(*) as count FROM students WHERE college_id = $1', [college.id]);
    const totalStudents = parseInt(studentsResult.rows[0].count, 10);
    
    // College-scoped department count
    const departmentsCount = await getCollegeDepartmentsCount(college);
    
    // The College Placement Drives page lists the shared drive directory.
    const activeDrives = await getActivePlacementDrivesCount();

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
        "SELECT count(*)::int as count FROM students WHERE college_id = $1 AND placement_status = 'Placed'",
        [college.id]
      ),
      getNominationStatistics(college.id),
    ]);
    const placements = placedResult.rows[0].count;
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
    let studentsChange = null;
    let studentsTrend = null;
    if (prevCount > 0) {
      const diff = Math.round(((curCount - prevCount) / prevCount) * 100);
      studentsChange = (diff >= 0 ? "+" : "") + diff + "%";
      studentsTrend = diff > 0 ? "up" : diff < 0 ? "down" : "neutral";
    }

    const stats = [
      { id: 1, title: "Total Students", value: totalStudents.toLocaleString(), change: studentsChange, trend: studentsTrend },
      { id: 2, title: "Placements", value: placements.toLocaleString() },
      { id: 3, title: "Placement Rate", value: placementRate },
      { id: 4, title: "Departments", value: String(departmentsCount) },
      { id: 5, title: "Active Drives", value: String(activeDrives) },
      { id: 6, title: "Companies", value: String(totalCompanies) },
      { id: 7, title: "Job Postings", value: String(jobPostings) },
      { id: 8, title: "Nominations", value: String(nominationStatistics.total_nominated) },
      { id: 9, title: "Shortlisted", value: String(nominationStatistics.total_shortlisted) },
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

const ACTIVITY_LIMIT = 5;
const UPDATE_LIMIT = 5;
const SOURCE_FETCH_LIMIT = 5;

const toIso = (value) => (value ? new Date(value).toISOString() : null);

const mergeByTimestamp = (items, limit) =>
  items
    .filter((item) => item && item.timestamp)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, limit);

/**
 * Recent college-scoped activities aggregated from live operational tables.
 * No fabricated rows — only real student, nomination, shortlist, drive, and report events.
 */
export const getDashboardActivities = async (userId) => {
  try {
    const college = await getCollegeByUser(userId);
    if (!college) return { success: true, data: [] };

    const collegeId = college.id;

    const [
      registeredStudents,
      updatedStudents,
      nominations,
      shortlists,
      driveNominations,
      driveEvents,
      companyEvents,
      reportEvents,
    ] = await Promise.all([
      pool.query(
        `SELECT id, name, created_at
         FROM students
         WHERE college_id = $1 AND created_at IS NOT NULL
         ORDER BY created_at DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT id, name, updated_at, created_at
         FROM students
         WHERE college_id = $1
           AND updated_at IS NOT NULL
           AND updated_at > created_at + INTERVAL '1 minute'
         ORDER BY updated_at DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT n.id, n.company_name, n.role, n.status, n.nomination_date, n.created_at,
                s.name AS student_name
         FROM student_nominations n
         LEFT JOIN students s ON s.id = n.student_id
         WHERE n.college_id = $1
            OR (n.college_id IS NULL AND s.college_id = $1)
         ORDER BY COALESCE(n.nomination_date, n.created_at) DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT ss.id, ss.company_name, ss.round, ss.status, ss.shortlist_date, ss.created_at,
                s.name AS student_name
         FROM shortlisted_students ss
         LEFT JOIN students s ON s.id = ss.student_id
         WHERE ss.college_id = $1
            OR (ss.college_id IS NULL AND s.college_id = $1)
         ORDER BY COALESCE(ss.shortlist_date, ss.created_at) DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT dn.id, dn.status, dn.nominated_at, dn.updated_at,
                s.name AS student_name,
                pd.company AS company_name,
                pd.role
         FROM drive_nominations dn
         INNER JOIN students s ON s.id = dn.student_id AND s.college_id = $1
         LEFT JOIN placement_drives pd ON pd.id = dn.drive_id
         ORDER BY COALESCE(dn.nominated_at, dn.updated_at) DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT pd.id, pd.company, pd.role, pd.status, pd.created_at, pd.updated_at
         FROM placement_drives pd
         WHERE EXISTS (
           SELECT 1
           FROM drive_nominations dn
           INNER JOIN students s ON s.id = dn.student_id AND s.college_id = $1
           WHERE dn.drive_id = pd.id
         )
         OR EXISTS (
           SELECT 1
           FROM student_nominations n
           LEFT JOIN students s ON s.id = n.student_id
           WHERE n.drive_id = pd.id
             AND (n.college_id = $1 OR s.college_id = $1)
         )
         OR EXISTS (
           SELECT 1 FROM drive_eligibility de
           WHERE de.drive_id = pd.id
             AND EXISTS (
               SELECT 1 FROM students s2
               WHERE s2.college_id = $1
                 AND s2.department IS NOT NULL
                 AND (
                   s2.department = ANY(de.allowed_branches)
                   OR s2.department ILIKE ANY (SELECT '%' || b || '%' FROM unnest(de.allowed_branches) b)
                 )
             )
         )
         ORDER BY COALESCE(pd.updated_at, pd.created_at) DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT c.id, c.name, c.status, c.created_at, c.updated_at, c.verified_at
         FROM companies c
         WHERE EXISTS (
           SELECT 1 FROM student_nominations n
           LEFT JOIN students s ON s.id = n.student_id
           WHERE n.company_id = c.id
             AND (n.college_id = $1 OR s.college_id = $1)
         )
         OR EXISTS (
           SELECT 1 FROM shortlisted_students ss
           LEFT JOIN students s ON s.id = ss.student_id
           WHERE ss.company_id = c.id
             AND (ss.college_id = $1 OR s.college_id = $1)
         )
         OR EXISTS (
           SELECT 1 FROM placement_drives pd
           WHERE LOWER(TRIM(pd.company)) = LOWER(TRIM(c.name))
             AND (
               EXISTS (
                 SELECT 1 FROM drive_nominations dn
                 INNER JOIN students s ON s.id = dn.student_id AND s.college_id = $1
                 WHERE dn.drive_id = pd.id
               )
               OR EXISTS (
                 SELECT 1 FROM student_nominations n
                 LEFT JOIN students s ON s.id = n.student_id
                 WHERE n.drive_id = pd.id
                   AND (n.college_id = $1 OR s.college_id = $1)
               )
             )
         )
         ORDER BY COALESCE(c.updated_at, c.created_at) DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
      pool.query(
        `SELECT id, report_month, created_at, updated_at, total_placed, placement_rate
         FROM monthly_reports
         WHERE college_id = $1
         ORDER BY COALESCE(updated_at, created_at) DESC
         LIMIT $2`,
        [collegeId, SOURCE_FETCH_LIMIT]
      ),
    ]);

    const activities = [];

    for (const row of registeredStudents.rows) {
      activities.push({
        id: `student-registered-${row.id}`,
        type: 'student_registered',
        title: 'New Student Registration',
        description: `${row.name} has been registered.`,
        timestamp: toIso(row.created_at),
        status: 'Completed',
      });
    }

    for (const row of updatedStudents.rows) {
      activities.push({
        id: `student-updated-${row.id}-${new Date(row.updated_at).getTime()}`,
        type: 'student_updated',
        title: 'Student Profile Updated',
        description: `${row.name}'s profile was updated.`,
        timestamp: toIso(row.updated_at),
        status: 'Completed',
      });
    }

    for (const row of nominations.rows) {
      const studentName = row.student_name || 'A student';
      const rolePart = row.role ? ` for ${row.role}` : '';
      activities.push({
        id: `nomination-${row.id}`,
        type: 'student_nominated',
        title: 'Student Nominated',
        description: `${studentName} was nominated to ${row.company_name}${rolePart}.`,
        timestamp: toIso(row.nomination_date || row.created_at),
        status: row.status || 'Nominated',
      });
    }

    for (const row of shortlists.rows) {
      const studentName = row.student_name || 'A student';
      const roundPart = row.round ? ` (${row.round})` : '';
      activities.push({
        id: `shortlist-${row.id}`,
        type: 'student_shortlisted',
        title: 'Student Shortlisted',
        description: `${studentName} was shortlisted by ${row.company_name}${roundPart}.`,
        timestamp: toIso(row.shortlist_date || row.created_at),
        status: row.status || 'Shortlisted',
      });
    }

    for (const row of driveNominations.rows) {
      const studentName = row.student_name || 'A student';
      const company = row.company_name || 'a placement drive';
      const rolePart = row.role ? ` — ${row.role}` : '';
      activities.push({
        id: `drive-nomination-${row.id}`,
        type: 'drive_nomination',
        title: 'Drive Nomination',
        description: `${studentName} was nominated for ${company}${rolePart}.`,
        timestamp: toIso(row.nominated_at || row.updated_at),
        status: row.status || 'Nominated',
      });
    }

    for (const row of driveEvents.rows) {
      const created = row.created_at ? new Date(row.created_at).getTime() : 0;
      const updated = row.updated_at ? new Date(row.updated_at).getTime() : 0;
      const isUpdate = updated > created + 60_000;
      activities.push({
        id: `drive-${isUpdate ? 'updated' : 'created'}-${row.id}-${updated || created}`,
        type: isUpdate ? 'drive_status_updated' : 'drive_created',
        title: isUpdate ? 'Placement Drive Updated' : 'Placement Drive Created',
        description: isUpdate
          ? `${row.company} — ${row.role} is now ${row.status}.`
          : `${row.company} — ${row.role} drive was created (${row.status}).`,
        timestamp: toIso(isUpdate ? row.updated_at : row.created_at),
        status: row.status || 'Info',
      });
    }

    for (const row of companyEvents.rows) {
      const created = row.created_at ? new Date(row.created_at).getTime() : 0;
      const updated = row.updated_at ? new Date(row.updated_at).getTime() : 0;
      const status = (row.status || '').toLowerCase();
      let title = 'Company Registration';
      let description = `${row.name} registered on the platform.`;
      let timestamp = row.created_at;
      let type = 'company_registered';

      if (status === 'approved') {
        title = 'Company Registration Approved';
        description = `${row.name} was approved as a recruiting company.`;
        timestamp = row.verified_at || row.updated_at || row.created_at;
        type = 'company_approved';
      } else if (status === 'rejected') {
        title = 'Company Registration Rejected';
        description = `${row.name}'s registration was rejected.`;
        timestamp = row.updated_at || row.created_at;
        type = 'company_rejected';
      } else if (updated > created + 60_000) {
        title = 'Company Status Updated';
        description = `${row.name} status is now ${row.status}.`;
        timestamp = row.updated_at;
        type = 'company_updated';
      }

      activities.push({
        id: `company-${type}-${row.id}`,
        type,
        title,
        description,
        timestamp: toIso(timestamp),
        status: row.status || 'Info',
      });
    }

    for (const row of reportEvents.rows) {
      activities.push({
        id: `report-${row.id}`,
        type: 'placement_report_uploaded',
        title: 'Placement Report Uploaded',
        description: `Placement report for ${row.report_month} was uploaded (${row.total_placed ?? 0} placed, ${row.placement_rate ?? 0}% rate).`,
        timestamp: toIso(row.updated_at || row.created_at),
        status: 'Completed',
      });
    }

    return {
      success: true,
      data: mergeByTimestamp(activities, ACTIVITY_LIMIT),
    };
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch dashboard activities");
  }
};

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
    const college = await getCollegeByUser(userId);
    // Institutional billing/revenue tracking is not enabled for college tenants in the current platform schema.
    // Return explicit empty/unavailable state rather than simulated or hardcoded financial metrics.
    const revenueData = {
      monthlyRevenue: [],
      unavailable: true,
      message: "Revenue metrics are not tracked for this institution.",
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

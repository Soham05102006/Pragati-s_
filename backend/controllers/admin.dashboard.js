import { pool } from '../config/db.js';

// @desc    Get Admin Dashboard Stats
// @route   GET /api/v1/admin/dashboard
// @access  Private (Admin only)
export const getSystemStats = async (req, res) => {
  try {
    // 1. Count users by role
    const userRoleCounts = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE role = 'student')::int AS students,
        COUNT(*) FILTER (WHERE role = 'mentor')::int AS mentors,
        COUNT(*) FILTER (WHERE role = 'college')::int AS colleges,
        COUNT(*) FILTER (WHERE role = 'company')::int AS companies
      FROM users
    `);
    const users = userRoleCounts.rows[0] || { students: 0, mentors: 0, colleges: 0, companies: 0 };

    // 2. Count company status
    const companyStatusCounts = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
        COUNT(*) FILTER (WHERE status = 'pending' OR status IS NULL)::int AS pending
      FROM companies
    `);
    const companiesStatus = companyStatusCounts.rows[0] || { approved: 0, pending: 0 };

    // 3. Count disputes
    const disputeCounts = await pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
        COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved
      FROM disputes
    `);
    const disputes = disputeCounts.rows[0] || { total: 0, pending: 0, resolved: 0 };

    // 4. Count recruitment drives and applicants
    const [drivesRes, appsRes] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total FROM recruitment_drives`),
      pool.query(`SELECT COUNT(*)::int AS total FROM student_drive_progress`)
    ]);

    const totalDrives = drivesRes.rows[0]?.total || 0;
    const totalApplicants = appsRes.rows[0]?.total || 0;
    const systemRevenue = totalDrives * 1500;

    res.status(200).json({
      success: true,
      data: {
        users,
        companiesStatus,
        disputes,
        drives: {
          totalCount: totalDrives,
          totalApplicants
        },
        systemRevenue
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

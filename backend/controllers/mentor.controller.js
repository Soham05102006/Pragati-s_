import { pool } from '../config/db.js';
import { resolveUserIntId } from '../utils/userResolver.js';

const getProfile = async (req, res) => {
  try {
    const rawUserId = req.user?.id || req.user?.userId || req.user?.uid;

    if (!rawUserId) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const intUserId = await resolveUserIntId(rawUserId);
    if (!intUserId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    let mentorResult = await pool.query(
      `SELECT
          m.id AS mentor_id,
          u.full_name,
          m.bio,
          m.avatar_url,
          m.expertise_tags,
          m.verified,
          m.availability_json
       FROM mentors m
       JOIN users u ON m.user_id = u.id
       WHERE u.id = $1 OR m.user_id = $1`,
      [intUserId]
    );

    if (mentorResult.rows.length === 0) {
      // Ensure mentor profile row exists for authenticated mentor user
      await pool.query(
        `INSERT INTO mentors (user_id, bio, expertise_tags, status, verified)
         VALUES ($1, '', ARRAY[]::text[], 'active', false)
         ON CONFLICT DO NOTHING`,
        [intUserId]
      );

      mentorResult = await pool.query(
        `SELECT
            m.id AS mentor_id,
            u.full_name,
            m.bio,
            m.avatar_url,
            m.expertise_tags,
            m.verified,
            m.availability_json
         FROM mentors m
         JOIN users u ON m.user_id = u.id
         WHERE u.id = $1 OR m.user_id = $1`,
        [intUserId]
      );
    }

    const mentor = mentorResult.rows[0];
    if (!mentor) {
      return res.status(404).json({ message: "Mentor profile not found" });
    }

    let assignedDrives = [];
    try {
      const drivesResult = await pool.query(
        `SELECT id AS drive_id, title AS drive_title FROM recruitment_drives WHERE mentor_id = $1`,
        [intUserId]
      );
      assignedDrives = drivesResult.rows.map((row) => ({
        driveId: row.drive_id,
        title: row.drive_title,
      }));
    } catch (e) {
      assignedDrives = [];
    }

    return res.status(200).json({
      mentorId: mentor.mentor_id,
      fullName: mentor.full_name,
      bio: mentor.bio,
      avatarUrl: mentor.avatar_url,
      expertiseTags: mentor.expertise_tags || [],
      availability_json: mentor.availability_json || {},
      verified: mentor.verified,
      assignedDrives,
    });
  } catch (err) {
    console.error("mentor.controller getProfile error:", err);
    return res.status(500).json({
      message: "Internal Server Error",
    });
  }
};

const updateProfile = async (req, res) => {
  try {
    const rawUserId = req.user?.id || req.user?.userId || req.user?.uid;

    if (!rawUserId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const intUserId = await resolveUserIntId(rawUserId);
    const { bio, expertiseTags, avatarUrl, availability } = req.body || {};
    const updatedFields = {};

    const mentorResult = await pool.query(
      `
      UPDATE mentors
      SET
        bio = COALESCE($1, bio),
        expertise_tags = COALESCE($2, expertise_tags),
        avatar_url = COALESCE($3, avatar_url),
        availability_json = COALESCE($4, availability_json)
      WHERE user_id = $5
      RETURNING *
      `,
      [bio, expertiseTags, avatarUrl, availability, intUserId]
    );

    if (mentorResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Mentor profile not found",
      });
    }

    if (bio !== undefined) updatedFields.bio = bio;
    if (expertiseTags !== undefined) updatedFields.expertiseTags = expertiseTags;
    if (avatarUrl !== undefined) updatedFields.avatarUrl = avatarUrl;
    if (availability !== undefined) updatedFields.availabilityJson = availability;

    return res.status(200).json({
      success: true,
      updatedAt: new Date().toISOString(),
      profile: updatedFields,
    });
  } catch (err) {
    console.error("mentor.controller updateProfile error:", err);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

const getDashboard = async (req, res) => {
  try {
    const rawUserId = req.user?.id || req.user?.userId || req.user?.uid;
    if (!rawUserId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const intUserId = await resolveUserIntId(rawUserId);
    if (!intUserId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const mentorRes = await pool.query(
      `SELECT m.id, u.full_name
       FROM mentors m
       JOIN users u ON u.id = m.user_id
       WHERE m.user_id = $1
       LIMIT 1`,
      [intUserId]
    );
    const mentorId = mentorRes.rows[0]?.id || intUserId;
    const mentorName = mentorRes.rows[0]?.full_name || "";

    const safeQuery = async (sql, params, fallbackRows = []) => {
      try {
        const r = await pool.query(sql, params);
        return r.rows;
      } catch {
        return fallbackRows;
      }
    };

    const [courseRows, driveRows, sessionRows, assessmentRows, assignmentRows] = await Promise.all([
      safeQuery(`SELECT COUNT(*)::int AS count FROM courses WHERE mentor_id = $1`, [mentorId], [{ count: 0 }]),
      safeQuery(`SELECT COUNT(*)::int AS count FROM recruitment_drives WHERE mentor_id = $1`, [intUserId], [{ count: 0 }]),
      safeQuery(
        `SELECT id, title, session_type, scheduled_at, status
         FROM live_sessions
         WHERE mentor_id = $1
         ORDER BY scheduled_at ASC NULLS LAST
         LIMIT 10`,
        [mentorId]
      ),
      safeQuery(`SELECT COUNT(*)::int AS count FROM assessments WHERE created_by = $1`, [intUserId], [{ count: 0 }]),
      safeQuery(`SELECT COUNT(*)::int AS count FROM assignments WHERE mentor_id = $1`, [mentorId], [{ count: 0 }]),
    ]);

    const menteeRows = await safeQuery(
      `SELECT DISTINCT s.id,
              COALESCE(NULLIF(s.full_name, ''), s.name, 'Student') AS name,
              COALESCE(NULLIF(s.department, ''), NULLIF(s.course, ''), 'General') AS domain,
              COALESCE(s.cgpa, 0)::numeric AS cgpa
       FROM students s
       WHERE EXISTS (SELECT 1 FROM assignments a WHERE a.mentor_id = $1 AND a.student_id = s.id)
          OR EXISTS (
            SELECT 1 FROM mentor_course_student_access access
            JOIN courses c ON c.id = access.course_id AND c.mentor_id = $1
            WHERE access.student_id = s.id
          )
          OR EXISTS (SELECT 1 FROM student_projects sp WHERE sp.student_id = s.id AND sp.mentor_name = $2)
          OR EXISTS (
            SELECT 1 FROM activity_submissions sub
            JOIN assessments a ON a.id = sub.assessment_id AND a.created_by = $3
            WHERE sub.student_id = s.id OR sub.student_id = s.user_id
          )
       ORDER BY name`,
      [mentorId, mentorName, intUserId]
    );

    const notificationRows = await safeQuery(
      `SELECT id, type, COALESCE(message, title, '') AS message, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 5`,
      [intUserId]
    );

    const totalCourses = courseRows[0]?.count || 0;
    const totalDrives = driveRows[0]?.count || 0;
    const totalSessions = sessionRows.length;
    const totalMentees = menteeRows.length;
    const assessments = assessmentRows[0]?.count || 0;
    const tasksAssigned = assignmentRows[0]?.count || 0;

    const now = Date.now();
    const upcomingSessions = sessionRows
      .filter((s) => !s.scheduled_at || new Date(s.scheduled_at).getTime() >= now - 86400000)
      .slice(0, 5)
      .map((s) => ({
        sessionId: s.id,
        title: s.title,
        scheduledAt: s.scheduled_at,
        status: s.status || "Scheduled",
      }));

    const domainCounts = new Map();
    const scoreEntries = [];
    for (const m of menteeRows) {
      domainCounts.set(m.domain, (domainCounts.get(m.domain) || 0) + 1);
      const cgpaNum = Number(m.cgpa);
      const readinessScore = Number.isFinite(cgpaNum) && cgpaNum > 0
        ? Math.min(100, Math.round((cgpaNum / 10) * 100))
        : 0;
      scoreEntries.push({
        studentId: m.id,
        name: m.name,
        domain: m.domain,
        readinessScore,
      });
    }

    const menteesByDomain = Array.from(domainCounts.entries()).map(([domain, count]) => ({ domain, count }));
    const topStudents = [...scoreEntries].sort((a, b) => b.readinessScore - a.readinessScore).slice(0, 5);

    const scoredStudents = scoreEntries.filter((e) => e.readinessScore > 0);
    const jobReadinessScore = scoredStudents.length > 0
      ? Math.round(scoredStudents.reduce((sum, e) => sum + e.readinessScore, 0) / scoredStudents.length)
      : 0;

    const buckets = { Excellent: 0, Good: 0, Average: 0, "Needs Improvement": 0 };
    for (const entry of scoreEntries) {
      if (entry.readinessScore >= 80) buckets.Excellent += 1;
      else if (entry.readinessScore >= 60) buckets.Good += 1;
      else if (entry.readinessScore >= 40) buckets.Average += 1;
      else buckets["Needs Improvement"] += 1;
    }

    const menteesProgress = totalMentees > 0
      ? Object.entries(buckets).map(([name, value]) => ({
          name,
          value,
          percent: Math.round((value / totalMentees) * 100),
        }))
      : [];

    const recentNotifications = notificationRows.map((n) => ({
      id: n.id,
      type: n.type || "info",
      message: n.message,
      createdAt: n.created_at,
    }));

    return res.status(200).json({
      success: true,
      data: {
        mentorId,
        activeDrives: totalDrives,
        totalDrives,
        totalCourses,
        totalSessions,
        totalMentees,
        activeSessions: upcomingSessions.length,
        assessments,
        tasksAssigned,
        placementProgress: jobReadinessScore,
        jobReadinessScore,
        upcomingSessions,
        topStudents,
        recentNotifications,
        menteesByDomain,
        menteesProgress,
      },
    });
  } catch (err) {
    console.error("mentor.controller getDashboard error:", err);
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

const getActivities = async (req, res) => {
  try {
    const rawUserId = req.user?.id || req.user?.userId || req.user?.uid;

    if (!rawUserId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const intUserId = await resolveUserIntId(rawUserId);

    const mentorResult = await pool.query(
      `SELECT id AS mentor_id FROM mentors WHERE user_id = $1`,
      [intUserId]
    );

    const mentorId = mentorResult.rows[0]?.mentor_id || intUserId;

    let activities = [];
    try {
      const sessionsResult = await pool.query(
        `SELECT
           id,
           title,
           session_type,
           scheduled_at,
           status,
           duration
         FROM live_sessions
         WHERE mentor_id = $1
         ORDER BY scheduled_at DESC`,
        [mentorId]
      );

      activities = sessionsResult.rows.map((row) => ({
        id: row.id,
        date: row.scheduled_at,
        type: row.session_type || "Session",
        title: row.title,
        status: row.status || "Scheduled",
        duration: row.duration || null,
      }));
    } catch (e) {
      activities = [];
    }

    return res.status(200).json({
      success: true,
      data: activities,
    });
  } catch (err) {
    console.error("mentor.controller getActivities error:", err);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

export { getProfile, updateProfile, getDashboard, getActivities };

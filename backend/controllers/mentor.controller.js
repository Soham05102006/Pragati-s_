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
      // Ensure mentor profile exists
      await pool.query(
        `INSERT INTO mentors (user_id, bio, expertise_tags, status, verified)
         VALUES ($1, 'Senior Technical Mentor & Placement Advisor', ARRAY['React', 'Node.js', 'PostgreSQL'], 'active', true)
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

    const mentor = mentorResult.rows[0] || {
      mentor_id: 1,
      full_name: req.user.name || "Demo Mentor",
      bio: "Senior Technical Mentor & Placement Advisor",
      avatar_url: null,
      expertise_tags: ["React", "Node.js", "PostgreSQL"],
      verified: true,
      availability_json: {}
    };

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
    const intUserId = await resolveUserIntId(rawUserId);

    const mentorRes = await pool.query(`SELECT id FROM mentors WHERE user_id = $1`, [intUserId]);
    const mentorId = mentorRes.rows[0]?.id || intUserId;

    let totalCourses = 0;
    try {
      const cRes = await pool.query(`SELECT COUNT(*)::int AS count FROM courses WHERE mentor_id = $1`, [mentorId]);
      totalCourses = cRes.rows[0]?.count || 0;
    } catch (e) {}

    let totalDrives = 0;
    try {
      const dRes = await pool.query(`SELECT COUNT(*)::int AS count FROM recruitment_drives WHERE mentor_id = $1`, [intUserId]);
      totalDrives = dRes.rows[0]?.count || 0;
    } catch (e) {}

    let totalSessions = 0;
    try {
      const sRes = await pool.query(`SELECT COUNT(*)::int AS count FROM live_sessions WHERE mentor_id = $1`, [mentorId]);
      totalSessions = sRes.rows[0]?.count || 0;
    } catch (e) {}

    return res.status(200).json({
      success: true,
      data: {
        totalCourses,
        totalDrives,
        totalSessions,
        mentorId
      }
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

import { pool } from "../config/db.js";
import fs from "fs";
import path from "path";
import { randomUUID } from "node:crypto";

const NOTES_FILE_PATH = path.resolve(process.cwd(), "database", "mentor_notes.json");

// Retained legacy notes fallback; the Mentees tab now uses PostgreSQL.
// eslint-disable-next-line no-unused-vars
const readNotes = () => {
  try {
    if (fs.existsSync(NOTES_FILE_PATH)) {
      const data = fs.readFileSync(NOTES_FILE_PATH, "utf8");
      return JSON.parse(data || "{}");
    }
  } catch (err) {
    console.error("⚠️ Error reading notes file:", err.message);
  }
  return {};
};

// eslint-disable-next-line no-unused-vars
const writeNotes = (notesMap) => {
  try {
    const dir = path.dirname(NOTES_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(NOTES_FILE_PATH, JSON.stringify(notesMap, null, 2), "utf8");
  } catch (err) {
    console.error("⚠️ Error writing notes file:", err.message);
  }
};

// eslint-disable-next-line no-unused-vars -- Retained legacy search data; search now uses PostgreSQL only.
const initialMockMentees = [
  {
    id: 1,
    name: "Rahul Sharma",
    email: "rahul.s@example.com",
    course: "MERN Stack",
    batch: "Batch 12",
    progress: 78,
    attendance: "92%",
    lastActive: "Today",
    status: "ACTIVE"
  },
  {
    id: 2,
    name: "Priya Singh",
    email: "priya.s@example.com",
    course: "Java Enterprise",
    batch: "Batch 9",
    progress: 45,
    attendance: "80%",
    lastActive: "Yesterday",
    status: "AT RISK"
  },
  {
    id: 3,
    name: "Kiran Kumar",
    email: "kiran.k@example.com",
    course: "Python Data Science",
    batch: "Batch 15",
    progress: 100,
    attendance: "99%",
    lastActive: "2 hrs ago",
    status: "COMPLETED"
  },
  {
    id: 4,
    name: "Amit Singh",
    email: "amit.s@example.com",
    course: "MERN Stack",
    batch: "Batch 12",
    progress: 12,
    attendance: "65%",
    lastActive: "5 days ago",
    status: "INACTIVE"
  }
];

const mockDrawerProfiles = {
  1: {
    name: "Rahul Sharma",
    role: "Frontend Developer Aspirant",
    phone: "+91 98765 43210",
    email: "rahul.s@example.com",
    joinDate: "Joined Jan 2026",
    batch: "Batch 12",
    overallProgress: 78,
    performance: {
      assignments: "18/20",
      projects: 3,
      certificates: 2
    },
    learningProgress: [
      { topic: "HTML Fundamentals", status: "COMPLETED" },
      { topic: "CSS & Modern Layouts", status: "COMPLETED" },
      { topic: "JavaScript Logic", status: "COMPLETED" },
      { topic: "React Framework", status: "IN PROGRESS" },
      { topic: "Node.js & Express", status: "PENDING" }
    ],
    recentActivity: [
      { action: "Submitted Assignment: React Hooks", time: "2 hours ago" },
      { action: "Completed quiz: JavaScript Essentials", time: "1 day ago" },
      { action: "Joined Batch 12 live session", time: "3 days ago" }
    ],
    notes: "Needs help in backend APIs and database schema design. Excellent communication skills..."
  },
  2: {
    name: "Priya Singh",
    role: "Java Backend Developer Aspirant",
    phone: "+91 98765 00001",
    email: "priya.s@example.com",
    joinDate: "Joined Nov 2025",
    batch: "Batch 9",
    overallProgress: 45,
    performance: {
      assignments: "10/20",
      projects: 1,
      certificates: 0
    },
    learningProgress: [
      { topic: "Java Syntax & Basics", status: "COMPLETED" },
      { topic: "Object Oriented Programming", status: "COMPLETED" },
      { topic: "Collections Framework", status: "IN PROGRESS" },
      { topic: "Spring Boot Introduction", status: "PENDING" },
      { topic: "Database Connectivity (JDBC/JPA)", status: "PENDING" }
    ],
    recentActivity: [
      { action: "Missed Assignment deadline: Collections", time: "Yesterday" },
      { action: "Logged in and viewed OOP slides", time: "3 days ago" },
      { action: "Booked 1-on-1 session with Mentor", time: "5 days ago" }
    ],
    notes: "Currently struggling with multi-threading and collections. Recommended additional reading material."
  },
  3: {
    name: "Kiran Kumar",
    role: "Data Analyst Aspirant",
    phone: "+91 91234 56789",
    email: "kiran.k@example.com",
    joinDate: "Joined Sep 2025",
    batch: "Batch 15",
    overallProgress: 100,
    performance: {
      assignments: "20/20",
      projects: 5,
      certificates: 4
    },
    learningProgress: [
      { topic: "Python Basics & Scripts", status: "COMPLETED" },
      { topic: "Pandas & Numpy Dataframes", status: "COMPLETED" },
      { topic: "Matplotlib & Seaborn Visuals", status: "COMPLETED" },
      { topic: "SQL for Data Science", status: "COMPLETED" },
      { topic: "Machine Learning Foundations", status: "COMPLETED" }
    ],
    recentActivity: [
      { action: "Completed course curriculum", time: "2 days ago" },
      { action: "Submitted Final Capstone Project", time: "5 days ago" },
      { action: "Received certificate of achievement", time: "1 week ago" }
    ],
    notes: "Outstanding performance! Highly self-motivated, ready for industry mock interviews."
  },
  4: {
    name: "Amit Singh",
    role: "Fullstack Developer Aspirant",
    phone: "+91 99887 76655",
    email: "amit.s@example.com",
    joinDate: "Joined Feb 2026",
    batch: "Batch 12",
    overallProgress: 12,
    performance: {
      assignments: "2/20",
      projects: 0,
      certificates: 0
    },
    learningProgress: [
      { topic: "Web Foundations & HTML", status: "IN PROGRESS" },
      { topic: "CSS Selectors & Styling", status: "PENDING" },
      { topic: "Responsive Layouts", status: "PENDING" },
      { topic: "Intro to Javascript", status: "PENDING" },
      { topic: "DOM Manipulation", status: "PENDING" }
    ],
    recentActivity: [
      { action: "Logged in briefly to view syllabus", time: "5 days ago" },
      { action: "Signed up for student portal", time: "2 weeks ago" }
    ],
    notes: "Highly inactive. Reached out multiple times, needs urgent counseling or batch adjustment."
  }
};

export const getMentees = async (req, res) => {
  try {
    const userRole = String(req.user?.role || "").trim().toLowerCase();
    const userId = Number(req.user?.id ?? req.user?.uid ?? req.user?.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({ error: "Invalid authenticated user context" });
    }

    const result = await pool.query(
      `SELECT
         s.id,
         COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), 'Student') AS name,
         s.email,
         s.phone,
         EXISTS (
           SELECT 1
           FROM mentor_course_student_access demo_access
           JOIN courses demo_course ON demo_course.id = demo_access.course_id
           JOIN mentors demo_mentor ON demo_mentor.id = demo_course.mentor_id
           WHERE demo_access.student_id = s.user_id
             AND demo_access.is_demo = TRUE
             AND demo_mentor.user_id = $2
         ) AS is_demo,
         COALESCE(NULLIF(TRIM(s.course), ''), 'General Program') AS course,
         COALESCE(NULLIF(TRIM(s.batch), ''), 'Batch N/A') AS batch,
         COALESCE(
           (SELECT ROUND(AVG(scp.progress))
            FROM student_course_progress scp
            WHERE scp.student_id = s.user_id),
           (SELECT ROUND(AVG(sp.completion_pct))
            FROM student_progress sp
            WHERE sp.student_id = s.user_id),
           (SELECT ROUND(AVG(sdp.training_completion))
            FROM student_drive_progress sdp
            WHERE sdp.student_id = s.id
              AND sdp.training_completion IS NOT NULL),
           0
         )::int AS progress,
         CASE
           WHEN attendance.session_count = 0 THEN NULL
           ELSE CONCAT(ROUND(100.0 * attendance.attended_count / attendance.session_count), '%')
         END AS attendance,
         recent.last_active_at,
         CASE
           WHEN recent.last_active_at IS NULL THEN 'No activity'
           ELSE TO_CHAR(recent.last_active_at, 'Mon DD')
         END AS last_active,
         CASE
           WHEN lower(COALESCE(s.placement_status, '')) IN ('placed', 'selected', 'completed') THEN 'COMPLETED'
           WHEN lower(COALESCE(s.status, '')) IN ('blocked', 'at risk') THEN 'AT RISK'
           WHEN lower(COALESCE(s.status, '')) IN ('verified', 'active') THEN 'ACTIVE'
           ELSE 'INACTIVE'
         END AS status,
         attendance.session_count
       FROM students s
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS session_count,
                COUNT(*) FILTER (WHERE sa.attended)::int AS attended_count
         FROM live_sessions ls
         LEFT JOIN session_attendance sa
           ON sa.session_id = ls.id AND sa.student_id = s.user_id
         WHERE ($1 = 'admin' OR ls.mentor_id = (
                  SELECT m.id FROM mentors m WHERE m.user_id = $2
                ))
           AND (
             (ls.drive_id IS NULL AND sa.id IS NOT NULL)
             OR EXISTS (
               SELECT 1
               FROM student_drive_progress sdp
               WHERE sdp.student_id = s.id AND sdp.drive_id = ls.drive_id
             )
           )
       ) attendance ON TRUE
       LEFT JOIN LATERAL (
         SELECT MAX(activity_at) AS last_active_at
         FROM (
           SELECT submission.submitted_at AS activity_at
           FROM assignments a
           JOIN assignment_submissions submission ON submission.assignment_id = a.id
           WHERE a.student_id = s.id
             AND submission.student_id = s.id
             AND ($1 = 'admin' OR a.mentor_id = (
                    SELECT m.id FROM mentors m WHERE m.user_id = $2
                  ))
           UNION ALL
           SELECT COALESCE(sa.attended_at, sa.created_at)
           FROM session_attendance sa
           WHERE sa.student_id = s.user_id AND sa.attended = TRUE
           UNION ALL
           SELECT project.created_at
           FROM student_projects project
           WHERE project.student_id = s.id
         ) events
       ) recent ON TRUE
       WHERE $1 = 'admin'
          OR EXISTS (
            SELECT 1
            FROM mentors m
            WHERE m.user_id = $2
              AND (
                EXISTS (
                  SELECT 1
                  FROM mentor_batch_assignments mba
                  WHERE mba.mentor_id = m.id
                    AND mba.status = 'active'
                    AND LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM(s.batch))
                )
                OR EXISTS (
                  SELECT 1
                  FROM student_drive_progress sdp
                  JOIN recruitment_drives rd ON rd.id = sdp.drive_id
                  WHERE sdp.student_id = s.id
                    AND rd.mentor_id = m.user_id
                )
                OR EXISTS (
                  SELECT 1
                  FROM mentor_course_student_access course_access
                  JOIN courses c ON c.id = course_access.course_id
                  WHERE course_access.student_id = s.user_id
                    AND c.mentor_id = m.id
                )
              )
          )
       ORDER BY s.name ASC`,
      [userRole, userId],
    );

    const students = (result.rows || []).map((student) => ({
      id: Number(student.id),
      name: student.name,
      email: student.email,
      isDemo: student.is_demo,
      phone: student.phone,
      course: student.course,
      batch: student.batch,
      progress: Number(student.progress) || 0,
      attendance: student.attendance || '—',
      lastActive: student.last_active || 'Recently',
      lastActiveAt: student.last_active_at,
      status: student.status || 'ACTIVE',
    }));

    const total = students.length;
    const completed = students.filter((student) => student.status === 'COMPLETED').length;
    const urgent = students.filter((student) => student.status === 'AT RISK').length;
    const active = students.filter((student) => student.status === 'ACTIVE').length;

    return res.status(200).json({
      stats: {
        total,
        active,
        completed,
        urgent,
      },
      students,
    });
  } catch (error) {
    console.error('Error in getMentees controller:', error);
    return res.status(500).json({ error: 'Failed to fetch mentees data' });
  }
};

export const getMenteeProfile = async (req, res) => {
  try {
    const studentId = parseInt(req.params.id, 10);
    const role = String(req.user?.role || "").trim().toLowerCase();
    const userId = Number(req.user?.id ?? req.user?.uid ?? req.user?.userId);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: "Invalid student ID" });
    }
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({ error: "Invalid authenticated user context" });
    }
    const result = await pool.query(
      `SELECT
         s.id,
         s.user_id,
         COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), 'Student') AS name,
         s.email,
         s.phone,
         EXISTS (
           SELECT 1
           FROM mentor_course_student_access demo_access
           JOIN courses demo_course ON demo_course.id = demo_access.course_id
           JOIN mentors demo_mentor ON demo_mentor.id = demo_course.mentor_id
           WHERE demo_access.student_id = s.user_id
             AND demo_access.is_demo = TRUE
             AND demo_mentor.user_id = $3
         ) AS is_demo,
         COALESCE(NULLIF(TRIM(s.course), ''), 'General Program') AS course,
         COALESCE(NULLIF(TRIM(s.batch), ''), 'Batch N/A') AS batch,
         s.created_at,
         s.status,
         s.placement_status,
         COALESCE(
           (SELECT ROUND(AVG(scp.progress))
            FROM student_course_progress scp
            WHERE scp.student_id = s.user_id),
           (SELECT ROUND(AVG(sp.completion_pct))
            FROM student_progress sp
            WHERE sp.student_id = s.user_id),
           (SELECT ROUND(AVG(sdp.training_completion))
            FROM student_drive_progress sdp
            WHERE sdp.student_id = s.id
              AND sdp.training_completion IS NOT NULL),
           0
         )::int AS progress,
         (SELECT COUNT(*)::int
          FROM assignments a
          WHERE a.student_id = s.id
            AND ($2 = 'admin' OR a.mentor_id = (
              SELECT m.id FROM mentors m WHERE m.user_id = $3
            ))) AS assignment_count,
         (SELECT COUNT(DISTINCT a.id)::int
          FROM assignments a
          JOIN assignment_submissions submission
            ON submission.assignment_id = a.id AND submission.student_id = s.id
          WHERE a.student_id = s.id
            AND ($2 = 'admin' OR a.mentor_id = (
              SELECT m.id FROM mentors m WHERE m.user_id = $3
            ))) AS submitted_assignment_count,
         (SELECT COUNT(*)::int FROM student_projects project
          WHERE project.student_id = s.id) AS project_count,
         (SELECT COUNT(*)::int FROM certificates certificate
          WHERE certificate.student_id = s.user_id) AS certificate_count,
         attendance.session_count,
         attendance.attended_count
       FROM students s
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS session_count,
                COUNT(*) FILTER (WHERE sa.attended)::int AS attended_count
         FROM live_sessions ls
         LEFT JOIN session_attendance sa
           ON sa.session_id = ls.id AND sa.student_id = s.user_id
         WHERE ($2 = 'admin' OR ls.mentor_id = (
                  SELECT m.id FROM mentors m WHERE m.user_id = $3
                ))
           AND (
             (ls.drive_id IS NULL AND sa.id IS NOT NULL)
             OR EXISTS (
               SELECT 1 FROM student_drive_progress sdp
               WHERE sdp.student_id = s.id AND sdp.drive_id = ls.drive_id
             )
           )
       ) attendance ON TRUE
       WHERE s.id = $1
         AND (
           $2 = 'admin'
           OR EXISTS (
             SELECT 1
             FROM mentors m
             WHERE m.user_id = $3
               AND (
                 EXISTS (
                   SELECT 1 FROM mentor_batch_assignments mba
                   WHERE mba.mentor_id = m.id
                     AND mba.status = 'active'
                     AND LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM(s.batch))
                 )
                 OR EXISTS (
                   SELECT 1
                   FROM student_drive_progress sdp
                   JOIN recruitment_drives rd ON rd.id = sdp.drive_id
                   WHERE sdp.student_id = s.id AND rd.mentor_id = m.user_id
                 )
                 OR EXISTS (
                   SELECT 1
                   FROM mentor_course_student_access course_access
                   JOIN courses c ON c.id = course_access.course_id
                   WHERE course_access.student_id = s.user_id
                     AND c.mentor_id = m.id
                 )
               )
           )
         )`,
      [studentId, role, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const student = result.rows[0];
    const progress = Math.max(0, Math.min(100, Number(student.progress) || 0));
    const [learningResult, activityResult, notesResult] = await Promise.all([
      pool.query(
        `SELECT
           tc.title || ' · ' || cm.title AS topic,
           CASE
             WHEN COUNT(l.id) = 0 THEN 'PENDING'
             WHEN COUNT(lp.lesson_id) = COUNT(l.id) THEN 'COMPLETED'
             WHEN COUNT(lp.lesson_id) > 0 THEN 'IN PROGRESS'
             ELSE 'PENDING'
           END AS status
         FROM student_course_enrollments enrollment
         JOIN training_courses tc ON tc.id = enrollment.course_id
         JOIN course_modules cm ON cm.course_id = tc.id
         LEFT JOIN lessons l ON l.module_id = cm.id
         LEFT JOIN lesson_progress lp
           ON lp.lesson_id = l.id AND lp.student_id = $1 AND lp.completed = TRUE
         WHERE enrollment.student_id = $1 AND enrollment.status = 'active'
         GROUP BY tc.title, cm.id, cm.title, cm.module_order
         ORDER BY tc.title, cm.module_order
         LIMIT 10`,
        [student.user_id],
      ),
      pool.query(
        `SELECT action, TO_CHAR(activity_at, 'Mon DD, YYYY') AS time
         FROM (
           SELECT 'Submitted assignment: ' || a.title AS action,
                  submission.submitted_at AS activity_at
           FROM assignments a
           JOIN assignment_submissions submission
             ON submission.assignment_id = a.id AND submission.student_id = $1
           WHERE a.student_id = $1
             AND ($2 = 'admin' OR a.mentor_id = (
               SELECT m.id FROM mentors m WHERE m.user_id = $3
             ))
           UNION ALL
           SELECT 'Attended session: ' || ls.title,
                  COALESCE(sa.attended_at, sa.created_at)
           FROM session_attendance sa
           JOIN live_sessions ls ON ls.id = sa.session_id
           WHERE sa.student_id = $4 AND sa.attended = TRUE
           UNION ALL
           SELECT 'Created project: ' || COALESCE(NULLIF(project.title, ''), 'Untitled project'),
                  project.created_at
           FROM student_projects project
           WHERE project.student_id = $1
         ) events
         WHERE activity_at IS NOT NULL
         ORDER BY activity_at DESC
         LIMIT 5`,
        [student.id, role, userId, student.user_id],
      ),
      pool.query(
        `SELECT notes FROM mentor_student_notes
         WHERE author_user_id = $1 AND student_id = $2`,
        [userId, studentId],
      ),
    ]);

    const attendance = Number(student.session_count)
      ? `${Math.round((Number(student.attended_count) / Number(student.session_count)) * 100)}%`
      : null;
    const profile = {
      id: Number(student.id),
      name: student.name,
      isDemo: student.is_demo,
      role: 'Student',
      phone: student.phone,
      email: student.email,
      joinDate: student.created_at ? `Joined ${new Date(student.created_at).toLocaleString('en-US', { month: 'short', year: 'numeric' })}` : 'Joined recently',
      batch: student.batch,
      course: student.course,
      overallProgress: progress,
      performance: {
        assignments: `${student.submitted_assignment_count} / ${student.assignment_count}`,
        projects: student.project_count,
        certificates: student.certificate_count,
      },
      attendance,
      learningProgress: learningResult.rows,
      recentActivity: activityResult.rows,
      notes: notesResult.rows[0]?.notes || '',
    };

    return res.status(200).json(profile);
  } catch (error) {
    console.error('Error in getMenteeProfile controller:', error);
    return res.status(500).json({ error: 'Failed to fetch student profile' });
  }
};

export const updateMenteeNotes = async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const notes = req.body?.notes;
    const role = String(req.user?.role || "").trim().toLowerCase();
    const userId = Number(req.user?.id ?? req.user?.uid ?? req.user?.userId);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: "Invalid student ID" });
    }
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({ error: "Invalid authenticated user context" });
    }
    if (typeof notes !== "string" || notes.length > 10000) {
      return res.status(400).json({ error: "Notes must be a string of 10,000 characters or fewer" });
    }

    const result = await pool.query(
      `INSERT INTO mentor_student_notes (author_user_id, student_id, notes)
       SELECT $3, s.id, $2
       FROM students s
       WHERE s.id = $1
         AND (
           $4 = 'admin'
           OR EXISTS (
             SELECT 1
             FROM mentors m
             WHERE m.user_id = $3
               AND (
                 EXISTS (
                   SELECT 1 FROM mentor_batch_assignments mba
                   WHERE mba.mentor_id = m.id
                     AND mba.status = 'active'
                     AND LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM(s.batch))
                 )
                 OR EXISTS (
                   SELECT 1
                   FROM student_drive_progress sdp
                   JOIN recruitment_drives rd ON rd.id = sdp.drive_id
                   WHERE sdp.student_id = s.id AND rd.mentor_id = m.user_id
                 )
                 OR EXISTS (
                   SELECT 1
                   FROM mentor_course_student_access course_access
                   JOIN courses c ON c.id = course_access.course_id
                   WHERE course_access.student_id = s.user_id
                     AND c.mentor_id = m.id
                 )
               )
           )
         )
       ON CONFLICT (author_user_id, student_id)
       DO UPDATE SET notes = EXCLUDED.notes, updated_at = NOW()
       RETURNING notes`,
      [studentId, notes, userId, role],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Student not found" });
    }

    return res.status(200).json({ success: true, message: "Notes updated successfully", notes: result.rows[0].notes });
  } catch (error) {
    console.error("Error in updateMenteeNotes controller:", error);
    return res.status(500).json({ error: "Failed to save mentor notes" });
  }
};

const resolveMentorConversation = async (client, studentId, userId, role) => {
  const result = await client.query(
    `SELECT
       s.id AS student_id,
       s.user_id AS student_user_id,
       COALESCE(NULLIF(TRIM(s.name), ''), NULLIF(TRIM(s.full_name), ''), 'Student') AS student_name,
       m.id AS mentor_id,
       m.user_id AS mentor_user_id,
       (
         m.id IS NOT NULL
         AND (
           EXISTS (
             SELECT 1
             FROM mentor_batch_assignments mba
             WHERE mba.mentor_id = m.id
               AND mba.status = 'active'
               AND LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM(s.batch))
           )
           OR EXISTS (
             SELECT 1
             FROM student_drive_progress sdp
             JOIN recruitment_drives rd ON rd.id = sdp.drive_id
             WHERE sdp.student_id = s.id
               AND rd.mentor_id = $2
           )
           OR EXISTS (
             SELECT 1
             FROM mentor_course_student_access course_access
             JOIN courses c ON c.id = course_access.course_id
             WHERE course_access.student_id = s.user_id
               AND c.mentor_id = m.id
           )
         )
       ) AS is_assigned
     FROM students s
     LEFT JOIN mentors m ON m.user_id = $2
     WHERE s.id = $1`,
    [studentId, userId],
  );

  const conversation = result.rows[0];
  if (!conversation) return null;
  if (role === "mentor" && (!conversation.mentor_id || !conversation.is_assigned)) {
    return { ...conversation, is_authorized: false };
  }

  return { ...conversation, is_authorized: true };
};

const serializeDirectMessage = (row) => ({
  id: row.id,
  senderId: row.sender_user_id ?? (row.sender_role === "student" ? row.student_id : null),
  recipientId: row.sender_role === "student" ? row.mentor_user_id : row.student_id,
  senderRole: row.sender_role,
  senderName: row.sender_name,
  message: row.content,
  text: row.content,
  timestamp: row.created_at,
  isRead: row.is_read,
  readAt: row.read_at,
});

export const getDirectMessages = async (req, res) => {
  let client;
  let transactionStarted = false;
  try {
    const authenticatedUserId = Number(req.user?.id ?? req.user?.uid ?? req.user?.userId);
    if (!Number.isInteger(authenticatedUserId) || authenticatedUserId <= 0) {
      return res.status(401).json({ error: "Invalid authenticated user context" });
    }

    const authenticatedRole = String(req.user?.role || "").trim().toLowerCase();
    if (authenticatedRole !== "mentor" && authenticatedRole !== "admin") {
      return res.status(403).json({ error: "Forbidden: Access is restricted to mentors and administrators" });
    }

    const studentId = parseInt(req.params.studentId, 10);
    if (!studentId || isNaN(studentId) || studentId <= 0) {
      return res.status(400).json({ error: "Invalid studentId parameter" });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const conversation = await resolveMentorConversation(
      client,
      studentId,
      authenticatedUserId,
      authenticatedRole,
    );
    if (!conversation) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({ error: "Mentee not found" });
    }
    if (!conversation.is_authorized) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(403).json({ error: "You are not assigned to this mentee" });
    }

    const whereClause = authenticatedRole === "admin"
      ? "student_id = $1"
      : "student_id = $1 AND mentor_id = $2";
    const queryValues = authenticatedRole === "admin"
      ? [studentId]
      : [studentId, conversation.mentor_id];

    await client.query(
      `UPDATE mentor_direct_messages
       SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
       WHERE ${whereClause}
         AND sender_role = 'student'
         AND is_read = FALSE`,
      queryValues,
    );

    const messagesResult = await client.query(
      `SELECT
         dm.*,
         mentor_user.id AS mentor_user_id
       FROM mentor_direct_messages dm
       LEFT JOIN mentors m ON m.id = dm.mentor_id
       LEFT JOIN users mentor_user ON mentor_user.id = m.user_id
       WHERE ${whereClause}
       ORDER BY dm.created_at ASC, dm.id ASC`,
      queryValues,
    );

    await client.query("COMMIT");
    transactionStarted = false;
    return res.status(200).json({
      success: true,
      data: messagesResult.rows.map(serializeDirectMessage),
    });
  } catch (error) {
    console.error("Error in getDirectMessages:", error);
    return res.status(500).json({ error: "Failed to fetch direct messages" });
  } finally {
    if (client) {
      if (transactionStarted) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Failed to roll back direct-message transaction:", rollbackError);
        }
      }
      client.release();
    }
  }
};

export const sendDirectMessage = async (req, res) => {
  let client;
  let transactionStarted = false;
  try {
    const authenticatedUserId = Number(req.user?.id ?? req.user?.uid ?? req.user?.userId);
    if (!Number.isInteger(authenticatedUserId) || authenticatedUserId <= 0) {
      return res.status(401).json({ error: "Invalid authenticated user context" });
    }

    const authenticatedRole = String(req.user?.role || "").trim().toLowerCase();
    if (authenticatedRole !== "mentor" && authenticatedRole !== "admin") {
      return res.status(403).json({ error: "Forbidden: Access is restricted to mentors and administrators" });
    }

    const studentId = parseInt(req.params.studentId, 10);
    if (!studentId || isNaN(studentId) || studentId <= 0) {
      return res.status(400).json({ error: "Invalid studentId parameter" });
    }

    const rawMessage = req.body?.message ?? req.body?.text;
    if (typeof rawMessage !== "string") {
      return res.status(400).json({ error: "Message must be a string" });
    }

    const message = rawMessage.trim();
    if (!message) {
      return res.status(400).json({ error: "Message content cannot be empty" });
    }

    const MAX_MESSAGE_LENGTH = 5000;
    if (message.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        error: `Message exceeds maximum allowed length of ${MAX_MESSAGE_LENGTH} characters`
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const conversation = await resolveMentorConversation(
      client,
      studentId,
      authenticatedUserId,
      authenticatedRole,
    );
    if (!conversation) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({ error: "Mentee not found" });
    }
    if (!conversation.is_authorized) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(403).json({ error: "You are not assigned to this mentee" });
    }

    const senderName = String(
      req.user?.name || req.user?.full_name || req.user?.email || "Mentor"
    ).trim();
    const result = await client.query(
      `INSERT INTO mentor_direct_messages
         (id, mentor_id, student_id, sender_user_id, sender_role, sender_name, content)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        `msg_${randomUUID()}`,
        conversation.mentor_id,
        studentId,
        authenticatedUserId,
        authenticatedRole,
        senderName,
        message,
      ],
    );

    await client.query("COMMIT");
    transactionStarted = false;
    return res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: serializeDirectMessage({
        ...result.rows[0],
        mentor_user_id: conversation.mentor_user_id,
      }),
    });
  } catch (error) {
    console.error("Error in sendDirectMessage:", error);
    return res.status(500).json({ error: "Failed to send direct message" });
  } finally {
    if (client) {
      if (transactionStarted) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Failed to roll back direct-message transaction:", rollbackError);
        }
      }
      client.release();
    }
  }
};

export const searchMentorEntities = async (req, res) => {
  try {
    const rawQuery = String(req.query.q || "");
    const query = rawQuery.trim().toLowerCase();

    if (!query) {
      return res.status(200).json({
        success: true,
        data: {
          mentees: [],
          projects: [],
          activities: []
        }
      });
    }

    // 1. Search mentees from the same authorized PostgreSQL cohort as the list.
    const searchRole = String(req.user?.role || "").trim().toLowerCase();
    const searchUserId = Number(req.user?.id ?? req.user?.uid ?? req.user?.userId);
    if (!Number.isInteger(searchUserId) || searchUserId <= 0) {
      return res.status(401).json({ success: false, message: "Invalid authenticated user context" });
    }
    const menteeResult = await pool.query(
      `SELECT s.id,
              COALESCE(NULLIF(TRIM(s.name), ''), NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(u.full_name), ''), 'Student') AS name,
              s.email,
              COALESCE(NULLIF(TRIM(s.course), ''), 'General Program') AS course,
              COALESCE(NULLIF(TRIM(s.batch), ''), 'Batch N/A') AS batch
       FROM students s
       LEFT JOIN users u ON s.user_id = u.id
       WHERE (
         LOWER(COALESCE(s.name, s.full_name, u.full_name, '')) LIKE $1
         OR LOWER(COALESCE(s.email, '')) LIKE $1
         OR LOWER(COALESCE(s.course, '')) LIKE $1
       )
         AND (
           $2 = 'admin'
           OR EXISTS (
             SELECT 1
             FROM mentors m
             WHERE m.user_id = $3
               AND (
                 EXISTS (
                   SELECT 1 FROM mentor_batch_assignments mba
                   WHERE mba.mentor_id = m.id
                     AND mba.status = 'active'
                     AND LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM(s.batch))
                 )
                 OR EXISTS (
                   SELECT 1
                   FROM student_drive_progress sdp
                   JOIN recruitment_drives rd ON rd.id = sdp.drive_id
                   WHERE sdp.student_id = s.id AND rd.mentor_id = m.user_id
                 )
                 OR EXISTS (
                   SELECT 1
                   FROM mentor_course_student_access course_access
                   JOIN courses c ON c.id = course_access.course_id
                   WHERE course_access.student_id = s.user_id
                     AND c.mentor_id = m.id
                 )
               )
           )
         )
       ORDER BY s.id ASC
       LIMIT 8`,
      [`%${query}%`, searchRole, searchUserId],
    );
    const matchedMentees = menteeResult.rows.map((student) => ({
      id: Number(student.id),
      name: student.name,
      email: student.email,
      course: student.course,
      batch: student.batch,
      type: "mentee",
      link: "/mentor/mentees",
      state: { openStudentId: Number(student.id), studentName: student.name },
    }));

    // 2. Search Projects (Mentor Portal Projects + Database Projects)
    const mentorPortalProjects = [
      { id: "proj-1", title: "Course LMS", category: "EdTech", description: "Learning Management System video playback course progress" },
      { id: "proj-2", title: "HR Management System", category: "Enterprise", description: "Enterprise human resource portal employee attendance payroll" },
      { id: "proj-3", title: "AI Chatbot MVP", category: "Artificial Intelligence", description: "Context-aware AI tutor chatbot programming assignments" },
      { id: "proj-4", title: "Banking App Beta", category: "FinTech", description: "Mobile banking dashboard real-time fund transfer biometric" },
      { id: "proj-5", title: "Healthcare Telemedicine Portal", category: "HealthTech", description: "Encrypted patient consultation platform video calls prescriptions" },
      { id: "proj-6", title: "E-Commerce Cloud Engine", category: "Cloud", description: "Scalable microservices-based commerce backend order tracking" }
    ];

    let dbProjects = [];
    try {
      const dbProjResult = await pool.query(
        `SELECT id,
                COALESCE(NULLIF(TRIM(title), ''), NULLIF(TRIM(project_title), ''), 'Project') AS title,
                COALESCE(description, project_description, '') AS description,
                batch_name
         FROM student_projects
         WHERE LOWER(COALESCE(title, project_title, '')) LIKE $1
            OR LOWER(COALESCE(description, project_description, '')) LIKE $1
         ORDER BY id ASC
         LIMIT 5`,
        [`%${query}%`]
      );
      if (dbProjResult?.rows) {
        dbProjects = dbProjResult.rows.map((p) => ({
          id: `sproj-${p.id}`,
          title: p.title,
          category: p.batch_name || "Full Stack",
          description: p.description
        }));
      }
    } catch {
      // Fallback handled below
    }

    const matchedPortalProjects = mentorPortalProjects.filter((p) =>
      p.title.toLowerCase().includes(query) ||
      p.category.toLowerCase().includes(query) ||
      p.description.toLowerCase().includes(query) ||
      query === "project" ||
      query === "projects"
    );

    const matchedProjects = [...matchedPortalProjects, ...dbProjects]
      .slice(0, 6)
      .map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        type: "project",
        link: "/mentor/projects-dashboard",
        state: { projectId: p.id, projectTitle: p.title }
      }));

    // 3. Search Activities / Assessments (Database Assessments)
    let matchedActivities = [];
    try {
      const dbAssessments = await pool.query(
        `SELECT id, title, type, difficulty, status
         FROM assessments
         WHERE LOWER(title) LIKE $1
            OR LOWER(type) LIKE $1
            OR $1 = '%assessment%'
            OR $1 = '%quiz%'
            OR $1 = '%test%'
         ORDER BY id ASC
         LIMIT 6`,
        [`%${query}%`]
      );
      if (dbAssessments?.rows?.length > 0) {
        matchedActivities = dbAssessments.rows.map((a) => ({
          id: a.id,
          title: a.title,
          category: a.type || "Assessment",
          type: "assessment",
          link: "/mentor/activities",
          state: { activityId: a.id, activityTitle: a.title }
        }));
      }
    } catch {
      // Fallback handled below
    }

    if (matchedActivities.length === 0) {
      const defaultActivities = [
        { id: 101, title: "React Component Lifecycle & Hooks Review", category: "Quiz" },
        { id: 102, title: "Node.js REST API Architecture Assessment", category: "Coding" },
        { id: 103, title: "Database Normalization & Indexing Assignment", category: "Assignment" },
        { id: 104, title: "Full Stack Deployment & Docker Walkthrough", category: "Assessment" }
      ];
      matchedActivities = defaultActivities
        .filter((a) =>
          a.title.toLowerCase().includes(query) ||
          a.category.toLowerCase().includes(query) ||
          query === "assessment" ||
          query === "quiz" ||
          query === "activity"
        )
        .slice(0, 5)
        .map((a) => ({
          id: a.id,
          title: a.title,
          category: a.category,
          type: "assessment",
          link: "/mentor/activities",
          state: { activityId: a.id, activityTitle: a.title }
        }));
    }

    return res.status(200).json({
      success: true,
      data: {
        mentees: matchedMentees,
        projects: matchedProjects,
        activities: matchedActivities
      }
    });
  } catch (error) {
    console.error("Error in searchMentorEntities:", error);
    return res.status(500).json({ error: "Failed to perform global search" });
  }
};

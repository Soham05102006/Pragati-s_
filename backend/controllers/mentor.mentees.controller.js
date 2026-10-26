import { pool } from "../config/db.js";
import fs from "fs";
import path from "path";
import { randomUUID } from "node:crypto";

const NOTES_FILE_PATH = path.resolve(process.cwd(), "database", "mentor_notes.json");

// Helper to read notes from persistent JSON file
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

// Helper to write notes to persistent JSON file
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
         COALESCE(NULLIF(TRIM(s.course), ''), 'General Program') AS course,
         COALESCE(NULLIF(TRIM(s.batch), ''), 'Batch N/A') AS batch,
         CASE
           WHEN s.cgpa IS NULL THEN 0
           ELSE LEAST(100, GREATEST(0, ROUND((s.cgpa / 10.0) * 100)))
         END AS progress,
         CASE
           WHEN lower(COALESCE(s.status, '')) = 'blocked' THEN '0%'
           WHEN lower(COALESCE(s.placement_status, '')) IN ('placed', 'selected', 'completed') THEN '100%'
           WHEN s.cgpa IS NOT NULL THEN CONCAT(LEAST(100, GREATEST(0, ROUND((s.cgpa / 10.0) * 100))), '%')
           ELSE '85%'
         END AS attendance,
         COALESCE(TO_CHAR(s.updated_at, 'Mon DD'), TO_CHAR(s.created_at, 'Mon DD'), 'Recently') AS last_active,
         CASE
           WHEN lower(COALESCE(s.status, '')) = 'blocked' THEN 'AT RISK'
           WHEN lower(COALESCE(s.placement_status, '')) IN ('placed', 'selected', 'completed') THEN 'COMPLETED'
           WHEN lower(COALESCE(s.status, '')) = 'verified' THEN 'ACTIVE'
           WHEN lower(COALESCE(s.status, '')) = 'pending' THEN 'INACTIVE'
           ELSE 'ACTIVE'
         END AS status
       FROM students s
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
              )
          )
       ORDER BY s.name ASC`,
      [userRole, userId],
    );

    const students = (result.rows || []).map((student) => ({
      id: Number(student.id),
      name: student.name,
      email: student.email,
      phone: student.phone,
      course: student.course,
      batch: student.batch,
      progress: Number(student.progress) || 0,
      attendance: student.attendance || '0%',
      lastActive: student.last_active || 'Recently',
      status: student.status || 'ACTIVE',
    }));

    const total = students.length;
    const completed = students.filter((student) => student.status === 'COMPLETED').length;
    const urgent = students.filter((student) => student.status === 'AT RISK').length;
    const active = total - completed - urgent;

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
    const result = await pool.query(
      `SELECT
         s.id,
         COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), 'Student') AS name,
         s.email,
         s.phone,
         COALESCE(NULLIF(TRIM(s.course), ''), 'General Program') AS course,
         COALESCE(NULLIF(TRIM(s.batch), ''), 'Batch N/A') AS batch,
         s.created_at,
         s.status,
         s.placement_status,
         COALESCE(s.cgpa, 0) AS cgpa
       FROM students s
       WHERE s.id = $1`,
      [studentId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const student = result.rows[0];
    const progress = Math.max(0, Math.min(100, Math.round((Number(student.cgpa) / 10) * 100)));
    const profile = {
      id: Number(student.id),
      name: student.name,
      role: 'Student',
      phone: student.phone || '+91 99999 88888',
      email: student.email,
      joinDate: student.created_at ? `Joined ${new Date(student.created_at).toLocaleString('en-US', { month: 'short', year: 'numeric' })}` : 'Joined recently',
      batch: student.batch,
      course: student.course,
      overallProgress: progress,
      performance: {
        assignments: `${Math.min(20, Math.max(0, Math.round(progress / 5)))} / 20`,
        projects: progress > 60 ? 2 : 1,
        certificates: progress > 80 ? 1 : 0,
      },
      learningProgress: [
        { topic: 'Core Coursework', status: progress >= 25 ? 'COMPLETED' : 'IN PROGRESS' },
        { topic: 'Assignments', status: progress >= 50 ? 'COMPLETED' : 'IN PROGRESS' },
        { topic: 'Project Work', status: progress >= 75 ? 'COMPLETED' : 'PENDING' },
        { topic: 'Career Readiness', status: progress >= 90 ? 'COMPLETED' : 'PENDING' },
      ],
      recentActivity: [
        { action: 'Viewed student portal', time: 'Recently' },
        { action: 'Updated profile details', time: 'Today' },
      ],
      notes: '',
    };

    const notesMap = readNotes();
    profile.notes = notesMap[studentId] !== undefined ? notesMap[studentId] : profile.notes;

    return res.status(200).json(profile);
  } catch (error) {
    console.error('Error in getMenteeProfile controller:', error);
    return res.status(500).json({ error: 'Failed to fetch student profile' });
  }
};

export const updateMenteeNotes = async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { notes } = req.body;

    const notesMap = readNotes();
    notesMap[studentId] = notes;
    writeNotes(notesMap);

    return res.status(200).json({
      success: true,
      message: "Notes updated successfully",
      notes
    });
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

    // 1. Search Mentees (Database + Mentee Cohort)
    let dbMentees = [];
    try {
      const dbResult = await pool.query(
        `SELECT s.id,
                COALESCE(NULLIF(TRIM(s.name), ''), NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(u.full_name), ''), 'Student') AS name,
                s.email,
                s.course,
                s.batch
         FROM students s
         LEFT JOIN users u ON s.user_id = u.id
         WHERE LOWER(COALESCE(s.name, s.full_name, u.full_name, '')) LIKE $1
            OR LOWER(COALESCE(s.email, '')) LIKE $1
            OR LOWER(COALESCE(s.course, '')) LIKE $1
         ORDER BY s.id ASC
         LIMIT 8`,
        [`%${query}%`]
      );
      if (dbResult?.rows) {
        dbMentees = dbResult.rows.map((s) => {
          const canonicalId = s.id > 100 ? s.id : s.id + 100;
          return {
            id: canonicalId,
            name: s.name,
            email: s.email,
            course: s.course || "Full Stack Web Development",
            batch: s.batch ? (String(s.batch).startsWith("Batch") ? String(s.batch) : `Batch ${s.batch}`) : "Batch 2026",
            type: "mentee",
            link: "/mentor/mentees",
            state: { openStudentId: canonicalId, studentName: s.name }
          };
        });
      }
    } catch (err) {
      console.warn("⚠️ Database query failed in searchMentorEntities for mentees:", err.message);
    }

    const mockMentees = initialMockMentees
      .filter((m) =>
        m.name.toLowerCase().includes(query) ||
        m.email.toLowerCase().includes(query) ||
        (m.course && m.course.toLowerCase().includes(query)) ||
        (m.batch && m.batch.toLowerCase().includes(query))
      )
      .map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        course: m.course,
        batch: m.batch,
        type: "mentee",
        link: "/mentor/mentees",
        state: { openStudentId: m.id, studentName: m.name }
      }));

    // Merge and de-duplicate by normalized email and name
    const seenEmails = new Set();
    const matchedMentees = [];
    for (const m of [...mockMentees, ...dbMentees]) {
      const key = (m.email || m.name || "").toLowerCase();
      if (!key || !seenEmails.has(key)) {
        if (key) seenEmails.add(key);
        matchedMentees.push(m);
      }
      if (matchedMentees.length >= 6) break;
    }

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

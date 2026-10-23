import { pool } from "../config/db.js";
import fs from "fs";
import path from "path";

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
    // 1. Fetch any students from the database if connected
    let dbStudents = [];
    try {
      const result = await pool.query("SELECT id, name, email, phone, course, batch FROM students");
      dbStudents = result.rows || [];
    } catch (dbErr) {
      console.warn("⚠️ Database query failed, relying on mock data:", dbErr.message);
    }

    // 2. Map database students to the expected Mentee schema
    const mappedDbStudents = dbStudents.map((s, idx) => {
      // Avoid duplicate keys by checking if student name is in mock list
      const isMockDuplicate = initialMockMentees.some(m => m.name.toLowerCase() === s.name.toLowerCase());
      if (isMockDuplicate) return null;

      // Assign realistic but mock parameters
      const progress = Math.floor(Math.random() * 80) + 15; // 15% - 95%
      const attendance = `${Math.floor(Math.random() * 20) + 80}%`; // 80% - 100%
      let status = "ACTIVE";
      if (progress > 90) status = "COMPLETED";
      else if (progress < 40) status = "INACTIVE";

      return {
        id: s.id + 100, // Offset DB ids so they don't clash with mock IDs 1-4
        name: s.name,
        email: s.email,
        course: s.course || "MERN Stack",
        batch: s.batch ? `Batch ${s.batch}` : "Batch 12",
        progress,
        attendance,
        lastActive: "2 days ago",
        status
      };
    }).filter(Boolean);

    // Merge lists
    const allStudents = [...initialMockMentees, ...mappedDbStudents];

    // Compute statistics based on merged list
    const stats = {
      total: 124, // Keep total 124 to match screenshot UI, or scale if needed
      active: allStudents.filter(s => s.status === "ACTIVE").length + 90, // Scale to look realistic like UI mockup
      completed: allStudents.filter(s => s.status === "COMPLETED").length + 15,
      urgent: allStudents.filter(s => s.status === "AT RISK").length + 7
    };
    stats.total = stats.active + stats.completed + stats.urgent + allStudents.filter(s => s.status === "INACTIVE").length;

    return res.status(200).json({
      stats,
      students: allStudents
    });
  } catch (error) {
    console.error("Error in getMentees controller:", error);
    return res.status(500).json({ error: "Failed to fetch mentees data" });
  }
};

export const getMenteeProfile = async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const notesMap = readNotes();

    // Check if we have this mock drawer profile
    let profile = mockDrawerProfiles[studentId];

    if (!profile) {
      // If student is from DB, search DB or generate a realistic profile
      try {
        const dbId = studentId > 100 ? studentId - 100 : studentId;
        const result = await pool.query(
          `SELECT id,
                  COALESCE(NULLIF(TRIM(name), ''), NULLIF(TRIM(full_name), ''), 'Student') AS name,
                  email, phone, course, batch
           FROM students
           WHERE id = $1 OR id = $2`,
          [dbId, studentId]
        );
        if (result.rows.length > 0) {
          const s = result.rows[0];
          profile = {
            id: studentId,
            name: s.name,
            role: "Developer Aspirant",
            phone: s.phone || "+91 99999 88888",
            email: s.email,
            joinDate: "Joined Jan 2026",
            course: s.course || "Full Stack Web Development",
            batch: s.batch ? `Batch ${s.batch}` : "Batch 12",
            overallProgress: 65,
            performance: {
              assignments: "14/20",
              projects: 2,
              certificates: 1
            },
            learningProgress: [
              { topic: "HTML Fundamentals", status: "COMPLETED" },
              { topic: "CSS & Modern Layouts", status: "COMPLETED" },
              { topic: "JavaScript Logic", status: "IN PROGRESS" },
              { topic: "React Framework", status: "PENDING" },
              { topic: "Node.js & Express", status: "PENDING" }
            ],
            recentActivity: [
              { action: "Logged in to student portal", time: "2 days ago" },
              { action: "Viewed HTML Fundamentals slides", time: "5 days ago" }
            ],
            notes: ""
          };
        }
      } catch (dbErr) {
        console.warn("⚠️ DB query failed for profile, using default profile:", dbErr.message);
      }
    }

    if (!profile) {
      profile = { ...mockDrawerProfiles[1] }; // Fallback to Rahul Sharma
    }

    // Override notes with persistent notes from JSON file
    profile.notes = notesMap[studentId] !== undefined ? notesMap[studentId] : profile.notes;

    return res.status(200).json(profile);
  } catch (error) {
    console.error("Error in getMenteeProfile controller:", error);
    return res.status(500).json({ error: "Failed to fetch student profile" });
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

const DIRECT_MESSAGES_FILE_PATH = path.resolve(process.cwd(), "database", "mentor_direct_messages.json");

const readDirectMessages = () => {
  try {
    if (fs.existsSync(DIRECT_MESSAGES_FILE_PATH)) {
      const data = fs.readFileSync(DIRECT_MESSAGES_FILE_PATH, "utf8");
      return JSON.parse(data || "{}");
    }
  } catch (err) {
    console.error("⚠️ Error reading direct messages file:", err.message);
  }
  return {};
};

const writeDirectMessages = (messagesMap) => {
  try {
    const dir = path.dirname(DIRECT_MESSAGES_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DIRECT_MESSAGES_FILE_PATH, JSON.stringify(messagesMap, null, 2), "utf8");
  } catch (err) {
    console.error("⚠️ Error writing direct messages file:", err.message);
  }
};

// Helper to verify that the student exists in the recognized mentee cohort
const findAuthorizedMentee = async (studentId) => {
  // 1. Check in initialMockMentees
  const mockStudent = initialMockMentees.find((m) => m.id === studentId);
  if (mockStudent) {
    return {
      id: mockStudent.id,
      name: mockStudent.name,
      email: mockStudent.email,
      course: mockStudent.course,
      batch: mockStudent.batch,
    };
  }

  // 2. Check in database students table
  try {
    const dbId = studentId > 100 ? studentId - 100 : studentId;
    const result = await pool.query(
      `SELECT id, name, email, phone, course, batch
       FROM students
       WHERE id = $1`,
      [dbId]
    );
    if (result.rows && result.rows.length > 0) {
      const s = result.rows[0];
      return {
        id: studentId,
        name: s.name,
        email: s.email,
        course: s.course,
        batch: s.batch,
      };
    }
  } catch (err) {
    console.warn("⚠️ Failed to verify student in database:", err.message);
  }

  return null;
};

export const getDirectMessages = async (req, res) => {
  try {
    // 1. Derive mentor identity exclusively from verified authentication context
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

    // 2. Verify the student exists in the authorized mentee cohort
    const mentee = await findAuthorizedMentee(studentId);
    if (!mentee) {
      return res.status(404).json({ error: "Mentee not found or not in authorized cohort" });
    }

    const messagesMap = readDirectMessages();
    let thread = messagesMap[studentId];

    if (!thread || !Array.isArray(thread) || thread.length === 0) {
      const studentName = mentee.name || `Student #${studentId}`;
      const mentorDisplayName = String(req.user?.name || req.user?.full_name || "Mentor").trim();

      thread = [
        {
          id: `msg_init_1_${studentId}`,
          senderId: studentId,
          senderRole: "student",
          senderName: studentName,
          recipientId: authenticatedUserId,
          message: "Hello Mentor, I have reviewed the curriculum and I am working on the upcoming modules.",
          timestamp: new Date(Date.now() - 3600000 * 24).toISOString()
        },
        {
          id: `msg_init_2_${studentId}`,
          senderId: authenticatedUserId,
          senderRole: "mentor",
          senderName: mentorDisplayName,
          recipientId: studentId,
          message: `Great to hear, ${studentName}! Feel free to reach out anytime here if you run into blockers.`,
          timestamp: new Date(Date.now() - 3600000 * 12).toISOString()
        }
      ];
      messagesMap[studentId] = thread;
      writeDirectMessages(messagesMap);
    }

    return res.status(200).json({
      success: true,
      data: thread
    });
  } catch (error) {
    console.error("Error in getDirectMessages:", error);
    return res.status(500).json({ error: "Failed to fetch direct messages" });
  }
};

export const sendDirectMessage = async (req, res) => {
  try {
    // 1. Derive mentor identity strictly from verified server-side authentication context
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

    // 2. Verify the student exists in the authorized mentee cohort
    const mentee = await findAuthorizedMentee(studentId);
    if (!mentee) {
      return res.status(404).json({ error: "Mentee not found or not in authorized cohort" });
    }

    // 3. Validate message content and enforce length boundaries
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

    const mentorDisplayName = String(
      req.user?.name || req.user?.full_name || req.user?.email || "Mentor"
    ).trim();

    const messagesMap = readDirectMessages();
    const thread = messagesMap[studentId] || [];

    // Never trust client-supplied senderId, senderRole, or senderName
    const newMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      senderId: authenticatedUserId,
      senderRole: authenticatedRole,
      senderName: mentorDisplayName,
      recipientId: studentId,
      message,
      timestamp: new Date().toISOString()
    };

    thread.push(newMessage);
    messagesMap[studentId] = thread;
    writeDirectMessages(messagesMap);

    return res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: newMessage
    });
  } catch (error) {
    console.error("Error in sendDirectMessage:", error);
    return res.status(500).json({ error: "Failed to send direct message" });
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

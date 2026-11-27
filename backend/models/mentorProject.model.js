import { pool } from "../config/db.js";

const parseJson = (value, fallback = []) => {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return fallback;
};

export const INITIAL_SEED_PROJECTS = [
  {
    id: "proj-1",
    title: "Course LMS",
    status: "active",
    progress: 82,
    students: 18,
    tasks: 26,
    deadline: "12 Aug",
    updatedAt: "2 hours ago",
    category: "EdTech",
    techStack: ["React", "Node.js", "Express", "PostgreSQL"],
    skills: ["React", "Node.js", "Express", "PostgreSQL"],
    type: "team",
    description:
      "A complete Learning Management System featuring interactive video playback, course progress tracking, and student peer review assignments.",
    avatars: [
      "https://i.pravatar.cc/100?img=1",
      "https://i.pravatar.cc/100?img=2",
      "https://i.pravatar.cc/100?img=3",
    ],
    showIssuesButton: false,
    issues: [],
    milestones: [
      { name: "Frontend Navigation & Routing", completed: true },
      { name: "Video Player & Progress Hook", completed: true },
      { name: "Quiz Engine Integration", completed: true },
      { name: "Peer Review Submission System", completed: false },
    ],
    studentList: [
      { name: "Rahul Sharma", role: "Team Lead", email: "rahul@pragati.edu", progress: 90 },
      { name: "Priya Patel", role: "Frontend Dev", email: "priya@pragati.edu", progress: 85 },
      { name: "Amit Verma", role: "Backend Dev", email: "amit@pragati.edu", progress: 75 },
    ],
    deliverables: [
      { id: "del-1", title: "GitHub Repository", required: true },
      { id: "del-2", title: "Deployment URL", required: true },
      { id: "del-3", title: "README Documentation", required: false },
    ],
    rubrics: [
      { id: "rub-1", title: "Code Quality & Architecture", weight: 30 },
      { id: "rub-2", title: "Feature Completeness", weight: 40 },
      { id: "rub-3", title: "Documentation & Readme", weight: 15 },
      { id: "rub-4", title: "Testing & Deployment", weight: 15 },
    ],
    settings: { allowLateSubmission: false, aiReview: true },
  },
  {
    id: "proj-2",
    title: "HR Management System",
    status: "risk",
    progress: 45,
    students: 12,
    tasks: 20,
    deadline: "Tomorrow",
    updatedAt: "30 mins ago",
    category: "Enterprise",
    techStack: ["React", "FastAPI", "MongoDB", "Docker"],
    skills: ["React", "FastAPI", "MongoDB", "Docker"],
    type: "team",
    description:
      "An automated enterprise human resource portal supporting employee attendance, payroll calculation, and leave request management workflows.",
    avatars: [
      "https://i.pravatar.cc/100?img=15",
      "https://i.pravatar.cc/100?img=18",
      "https://i.pravatar.cc/100?img=21",
    ],
    showIssuesButton: true,
    issues: [
      {
        id: "iss-1",
        title: "Auth JWT Token Expiration Desync",
        severity: "Critical",
        assignedTo: "Rahul Sharma",
        description: "Tokens expire after 15 minutes without refresh token rotation causing logout during form submissions.",
        resolved: false,
        status: "open",
      },
      {
        id: "iss-2",
        title: "Payroll Calculation Edge Case on Overtime",
        severity: "High",
        assignedTo: "Priya Patel",
        description: "Overtime hour multipliers fail when weekend shifts exceed 8 consecutive hours.",
        resolved: false,
        status: "open",
      },
      {
        id: "iss-3",
        title: "Database Migration Review Blocked",
        severity: "Medium",
        assignedTo: "Amit Verma",
        description: "2 team members pending PR review approvals before running Alembic migrations.",
        resolved: false,
        status: "open",
      },
    ],
    milestones: [
      { name: "Employee Directory & Schema", completed: true },
      { name: "Leave Management Workflow", completed: true },
      { name: "Attendance QR Logging API", completed: false },
      { name: "Payroll Disbursal Audit System", completed: false },
    ],
    studentList: [
      { name: "Sneha Reddy", role: "Fullstack Dev", email: "sneha.r@pragati.edu", progress: 50 },
      { name: "Karan Johar", role: "Backend Engineer", email: "karan@pragati.edu", progress: 40 },
    ],
    deliverables: [
      { id: "del-1", title: "GitHub Repository", required: true },
      { id: "del-2", title: "Deployment URL", required: true },
    ],
    rubrics: [
      { id: "rub-1", title: "Architecture", weight: 50 },
      { id: "rub-2", title: "Security & Role Access", weight: 50 },
    ],
    settings: { allowLateSubmission: false, aiReview: true },
  },
  {
    id: "proj-3",
    title: "AI Chatbot MVP",
    status: "active",
    progress: 68,
    students: 15,
    tasks: 18,
    deadline: "3 Days",
    updatedAt: "Yesterday",
    category: "Artificial Intelligence",
    techStack: ["Next.js", "Python", "LangChain", "OpenAI API"],
    skills: ["Next.js", "Python", "LangChain", "OpenAI API"],
    type: "team",
    description:
      "Context-aware AI tutor chatbot designed to assist students with live programming assignments and syllabus queries.",
    avatars: [
      "https://i.pravatar.cc/100?img=33",
      "https://i.pravatar.cc/100?img=42",
      "https://i.pravatar.cc/100?img=45",
    ],
    showIssuesButton: false,
    issues: [],
    milestones: [
      { name: "RAG Vector Store Setup", completed: true },
      { name: "Streaming Chat UI", completed: true },
      { name: "Rate Limiting & Safety Filter", completed: false },
    ],
    studentList: [
      { name: "Vikram Malhotra", role: "AI Engineer", email: "vikram@pragati.edu", progress: 70 },
      { name: "Ananya Iyer", role: "UI Designer", email: "ananya@pragati.edu", progress: 65 },
    ],
    deliverables: [{ id: "del-1", title: "GitHub Repository", required: true }],
    rubrics: [{ id: "rub-1", title: "Prompt Quality", weight: 100 }],
    settings: { allowLateSubmission: true, aiReview: true },
  },
  {
    id: "proj-4",
    title: "Banking App Beta",
    status: "active",
    progress: 91,
    students: 22,
    tasks: 34,
    deadline: "Next Week",
    updatedAt: "4 hours ago",
    category: "FinTech",
    techStack: ["React Native", "Spring Boot", "PostgreSQL", "Redis"],
    skills: ["React Native", "Spring Boot", "PostgreSQL", "Redis"],
    type: "team",
    description:
      "High-security mobile banking dashboard with real-time fund transfer, biometric authentication, and transaction statement generator.",
    avatars: [
      "https://i.pravatar.cc/100?img=12",
      "https://i.pravatar.cc/100?img=25",
      "https://i.pravatar.cc/100?img=37",
    ],
    showIssuesButton: false,
    issues: [],
    milestones: [
      { name: "Biometric Auth Flow", completed: true },
      { name: "Fund Transfer Engine", completed: true },
      { name: "PDF Statement Generator", completed: true },
      { name: "Load Testing & Penetration Audit", completed: false },
    ],
    studentList: [
      { name: "Devansh Nair", role: "Security Lead", email: "devansh@pragati.edu", progress: 95 },
      { name: "Tanvi Gupta", role: "Mobile Dev", email: "tanvi@pragati.edu", progress: 88 },
    ],
    deliverables: [{ id: "del-1", title: "Repository", required: true }],
    rubrics: [{ id: "rub-1", title: "Security", weight: 100 }],
    settings: { allowLateSubmission: false, aiReview: true },
  },
  {
    id: "proj-5",
    title: "Healthcare Telemedicine Portal",
    status: "risk",
    progress: 38,
    students: 9,
    tasks: 16,
    deadline: "Tomorrow",
    updatedAt: "1 hour ago",
    category: "HealthTech",
    techStack: ["React", "WebRTC", "Express", "PostgreSQL"],
    skills: ["React", "WebRTC", "Express", "PostgreSQL"],
    type: "team",
    description:
      "Encrypted patient consultation platform enabling scheduled video calls, digital prescriptions, and vital statistics dashboards.",
    avatars: [
      "https://i.pravatar.cc/100?img=50",
      "https://i.pravatar.cc/100?img=55",
    ],
    showIssuesButton: true,
    issues: [
      {
        id: "iss-51",
        title: "WebRTC Video Stream Latency Spikes",
        severity: "Critical",
        assignedTo: "Karan Johar",
        description: "STUN/TURN fallback server experiencing connection drops during simulated network throttling.",
        resolved: false,
        status: "open",
      },
      {
        id: "iss-52",
        title: "HIPAA Data Encryption Audit Incomplete",
        severity: "High",
        assignedTo: "Sneha Reddy",
        description: "Medical history documents stored in S3 require server-side encryption at rest keys.",
        resolved: false,
        status: "open",
      },
    ],
    milestones: [
      { name: "Patient Doctor Authentication", completed: true },
      { name: "WebRTC Signaling Server", completed: false },
      { name: "Prescription PDF Generator", completed: false },
    ],
    studentList: [
      { name: "Siddharth Joshi", role: "Lead Dev", email: "sid@pragati.edu", progress: 42 },
      { name: "Meera Sen", role: "Backend Dev", email: "meera@pragati.edu", progress: 35 },
    ],
    deliverables: [{ id: "del-1", title: "Repository", required: true }],
    rubrics: [{ id: "rub-1", title: "HIPAA Compliance", weight: 100 }],
    settings: { allowLateSubmission: false, aiReview: true },
  },
  {
    id: "proj-6",
    title: "E-Commerce Microservices",
    status: "completed",
    progress: 100,
    students: 16,
    tasks: 30,
    deadline: "Completed",
    updatedAt: "3 days ago",
    category: "E-Commerce",
    techStack: ["Node.js", "Docker", "Kubernetes", "Kafka", "MongoDB"],
    skills: ["Node.js", "Docker", "Kubernetes", "Kafka", "MongoDB"],
    type: "team",
    description:
      "Distributed microservices architecture including catalog service, shopping cart, payment gateway, and order fulfillment workers.",
    avatars: [
      "https://i.pravatar.cc/100?img=60",
      "https://i.pravatar.cc/100?img=62",
      "https://i.pravatar.cc/100?img=68",
    ],
    showIssuesButton: false,
    issues: [],
    milestones: [
      { name: "Auth & Product Catalog", completed: true },
      { name: "Kafka Event Broker Pipeline", completed: true },
      { name: "Stripe Payment Gateway Mock", completed: true },
      { name: "Kubernetes Cluster Deployment", completed: true },
    ],
    studentList: [
      { name: "Aditya Roy", role: "DevOps Engineer", email: "aditya@pragati.edu", progress: 100 },
      { name: "Rhea Kapoor", role: "Backend Engineer", email: "rhea@pragati.edu", progress: 100 },
    ],
    deliverables: [{ id: "del-1", title: "Repository", required: true }],
    rubrics: [{ id: "rub-1", title: "Kubernetes Reliability", weight: 100 }],
    settings: { allowLateSubmission: false, aiReview: true },
  },
];

const normalizeProjectRow = (row) => {
  if (!row) return null;
  const issues = parseJson(row.issues, []);
  const unresolvedCount = issues.filter((i) => !i.resolved && i.status !== "resolved").length;
  const createdAt = row.created_at
    ? new Date(row.created_at).toISOString()
    : new Date().toISOString();
  const updatedAtValue = row.updated_at ? Date.parse(row.updated_at) : NaN;

  return {
    id: row.id,
    title: row.title,
    status: row.status,
    progress: Number(row.progress || 0),
    students: Number(row.students || 0),
    tasks: Number(row.tasks || 0),
    deadline: row.deadline || "In 4 Weeks",
    updatedAt: Number.isNaN(updatedAtValue)
      ? createdAt
      : new Date(updatedAtValue).toISOString(),
    category: row.category || "General",
    techStack: parseJson(row.skills, []),
    skills: parseJson(row.skills, []),
    type: row.type || "individual",
    projectType: row.type || "individual",
    description: row.description || "",
    problemStatement: row.problem_statement || row.description || "",
    deliverables: parseJson(row.deliverables, []),
    rubrics: parseJson(row.rubrics, []),
    settings: parseJson(row.settings, {}),
    issues: issues.map((iss) => ({
      ...iss,
      resolved: Boolean(iss.resolved || iss.status === "resolved"),
      status: iss.resolved || iss.status === "resolved" ? "resolved" : iss.status || "open",
    })),
    milestones: parseJson(row.milestones, []),
    studentList: parseJson(row.student_list, []),
    avatars: parseJson(row.avatars, []),
    showIssuesButton: Boolean(row.show_issues_button || unresolvedCount > 0),
    createdBy: row.created_by,
    mentorUserId: row.mentor_user_id ? Number(row.mentor_user_id) : null,
    createdAt,
  };
};

const inMemoryProjects = INITIAL_SEED_PROJECTS.map((p) => ({ ...p }));

const isConnectionError = (error) => {
  if (!error) return false;
  if (
    error.code === "ECONNREFUSED" ||
    error.code === "ENOTFOUND" ||
    error.code === "ETIMEDOUT" ||
    error.code === "EHOSTUNREACH" ||
    error.code === "ENETUNREACH" ||
    error.code === "ECONNRESET"
  ) {
    return true;
  }
  if (
    typeof error.message === "string" &&
    (error.message.startsWith("connect ECONNREFUSED") ||
      error.message.startsWith("connect ETIMEDOUT") ||
      error.message.includes("getaddrinfo ENOTFOUND") ||
      error.message.includes("Connection terminated unexpectedly"))
  ) {
    return true;
  }
  return false;
};

export const ensureMentorProjectsSchema = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mentor_projects (
        id VARCHAR(100) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'active',
        progress INTEGER NOT NULL DEFAULT 0,
        students INTEGER NOT NULL DEFAULT 0,
        tasks INTEGER NOT NULL DEFAULT 0,
        deadline VARCHAR(100),
        category VARCHAR(100),
        skills JSONB DEFAULT '[]'::jsonb,
        type VARCHAR(50) DEFAULT 'individual',
        description TEXT,
        problem_statement TEXT,
        deliverables JSONB DEFAULT '[]'::jsonb,
        rubrics JSONB DEFAULT '[]'::jsonb,
        settings JSONB DEFAULT '{}'::jsonb,
        issues JSONB DEFAULT '[]'::jsonb,
        milestones JSONB DEFAULT '[]'::jsonb,
        student_list JSONB DEFAULT '[]'::jsonb,
        avatars JSONB DEFAULT '[]'::jsonb,
        show_issues_button BOOLEAN DEFAULT FALSE,
        updated_at VARCHAR(100),
        created_by VARCHAR(100),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } catch (error) {
    if (isConnectionError(error)) {
      return;
    }
    throw error;
  }
};

export const listMentorProjectsFromDb = async ({ userId, isAdmin = false } = {}) => {
  try {
    const numericUserId = Number.isSafeInteger(Number(userId)) ? Number(userId) : null;
    const res = await pool.query(
      `SELECT *
       FROM mentor_projects
       WHERE ($1::boolean OR created_by = $2 OR (mentor_user_id IS NOT NULL AND mentor_user_id = $3))
         AND status <> 'archived'
       ORDER BY created_at DESC`,
      [isAdmin, userId === undefined || userId === null ? null : String(userId), numericUserId],
    );
    return res.rows.map(normalizeProjectRow);
  } catch (error) {
    if (isConnectionError(error)) {
      if (process.env.NODE_ENV === "production") {
        throw error;
      }
      const creator = userId === undefined || userId === null ? null : String(userId);
      return inMemoryProjects.filter(
        (p) => (isAdmin || (creator && p.createdBy === creator)) && p.status !== "archived"
      );
    }
    throw error;
  }
};

export const getMentorProjectByIdFromDb = async (id, { userId, isAdmin = false } = {}) => {
  try {
    const numericUserId = Number.isSafeInteger(Number(userId)) ? Number(userId) : null;
    const res = await pool.query(
      `SELECT *
       FROM mentor_projects
       WHERE id = $1
         AND ($2::boolean OR created_by = $3 OR (mentor_user_id IS NOT NULL AND mentor_user_id = $4))
       LIMIT 1`,
      [id, isAdmin, userId === undefined || userId === null ? null : String(userId), numericUserId],
    );
    return res.rows.length > 0 ? normalizeProjectRow(res.rows[0]) : null;
  } catch (error) {
    if (isConnectionError(error)) {
      if (process.env.NODE_ENV === "production") {
        throw error;
      }
      const creator = userId === undefined || userId === null ? null : String(userId);
      const found = inMemoryProjects.find(
        (p) => String(p.id) === String(id) && (isAdmin || (creator && p.createdBy === creator))
      );
      return found ? { ...found } : null;
    }
    throw error;
  }
};

export const insertMentorProjectToDb = async (project) => {
  try {
    const mentorUserId = Number.isSafeInteger(Number(project.mentorUserId))
      ? Number(project.mentorUserId)
      : Number.isSafeInteger(Number(project.createdBy))
        ? Number(project.createdBy)
        : null;

    const res = await pool.query(
      `INSERT INTO mentor_projects (
        id, title, status, progress, students, tasks, deadline, category, skills,
        type, description, problem_statement, deliverables, rubrics, settings,
        issues, milestones, student_list, avatars, show_issues_button, updated_at, created_by, mentor_user_id, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
      RETURNING *`,
      [
        project.id,
        project.title,
        project.status,
        project.progress || 0,
        project.students || 0,
        project.tasks ?? (Array.isArray(project.deliverables) ? project.deliverables.length : 0),
        project.deadline || "In 4 Weeks",
        project.category || "General",
        JSON.stringify(project.skills || []),
        project.type || "individual",
        project.description || "",
        project.problemStatement || "",
        JSON.stringify(project.deliverables || []),
        JSON.stringify(project.rubrics || []),
        JSON.stringify(project.settings || {}),
        JSON.stringify(project.issues || []),
        JSON.stringify(project.milestones || []),
        JSON.stringify(project.studentList || []),
        JSON.stringify(project.avatars || []),
        Boolean(project.showIssuesButton),
        project.updatedAt || "Just now",
        project.createdBy === undefined || project.createdBy === null
          ? null
          : String(project.createdBy),
        mentorUserId,
        project.createdAt ? new Date(project.createdAt) : new Date(),
      ]
    );
    return normalizeProjectRow(res.rows[0]);
  } catch (error) {
    if (isConnectionError(error)) {
      if (process.env.NODE_ENV === "production") {
        throw error;
      }
      const normalized = {
        ...project,
        id: project.id || `proj_${Date.now()}`,
        status: project.status || "active",
        progress: Number(project.progress || 0),
        students: Number(project.students || 0),
        tasks: Number(project.tasks || 0),
        skills: project.skills || [],
        techStack: project.techStack || project.skills || [],
        createdBy:
          project.createdBy === undefined || project.createdBy === null
            ? null
            : String(project.createdBy),
        createdAt: project.createdAt || new Date().toISOString(),
        updatedAt: project.updatedAt || "Just now",
      };
      inMemoryProjects.push(normalized);
      return normalized;
    }
    throw error;
  }
};

export const updateMentorProjectInDb = async (
  id,
  updates = {},
  { userId, isAdmin = false } = {},
) => {
  const current = await getMentorProjectByIdFromDb(id, { userId, isAdmin });
  if (!current) return null;

  const merged = { ...current, ...updates };
  try {
    const res = await pool.query(
      `UPDATE mentor_projects SET
        title = $1, status = $2, progress = $3, students = $4, tasks = $5,
        deadline = $6, category = $7, skills = $8, type = $9, description = $10,
        problem_statement = $11, deliverables = $12, rubrics = $13, settings = $14,
        issues = $15, milestones = $16, student_list = $17, avatars = $18,
        show_issues_button = $19,
        updated_at = NOW()::text
      WHERE id = $20
        AND ($21::boolean OR created_by = $22)
      RETURNING *`,
      [
        merged.title,
        merged.status,
        merged.progress,
        merged.students,
        merged.tasks,
        merged.deadline,
        merged.category,
        JSON.stringify(merged.skills || []),
        merged.type,
        merged.description,
        merged.problemStatement,
        JSON.stringify(merged.deliverables || []),
        JSON.stringify(merged.rubrics || []),
        JSON.stringify(merged.settings || {}),
        JSON.stringify(merged.issues || []),
        JSON.stringify(merged.milestones || []),
        JSON.stringify(merged.studentList || []),
        JSON.stringify(merged.avatars || []),
        Boolean(merged.showIssuesButton),
        id,
        isAdmin,
        userId === undefined || userId === null ? null : String(userId),
      ]
    );
    return res.rows[0] ? normalizeProjectRow(res.rows[0]) : null;
  } catch (error) {
    if (isConnectionError(error)) {
      if (process.env.NODE_ENV === "production") {
        throw error;
      }
      const idx = inMemoryProjects.findIndex((p) => String(p.id) === String(id));
      if (idx !== -1) {
        inMemoryProjects[idx] = { ...inMemoryProjects[idx], ...updates, updatedAt: "Just now" };
        return inMemoryProjects[idx];
      }
      return null;
    }
    throw error;
  }
};

export const resolveIssueInDb = async (
  projectId,
  issueId,
  { userId, isAdmin = false },
) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const projectResult = await client.query(
      `SELECT *
       FROM mentor_projects
       WHERE id = $1
         AND ($2::boolean OR created_by = $3)
       FOR UPDATE`,
      [
        projectId,
        isAdmin,
        userId === undefined || userId === null ? null : String(userId),
      ],
    );
    if (!projectResult.rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }

    const project = normalizeProjectRow(projectResult.rows[0]);

    const issues = project.issues || [];
    let updatedIssue = null;

    const newIssues = issues.map((iss) => {
      if (String(iss.id) === String(issueId)) {
        updatedIssue = {
          ...iss,
          resolved: true,
          status: "resolved",
          resolvedAt: new Date().toISOString(),
        };
        return updatedIssue;
      }
      return iss;
    });

    if (!updatedIssue) {
      await client.query("ROLLBACK");
      return null;
    }

    const unresolvedRemain = newIssues.some((i) => !i.resolved && i.status !== "resolved");
    const updates = {
      issues: newIssues,
      showIssuesButton: unresolvedRemain,
      status: !unresolvedRemain && project.status === "risk" ? "active" : project.status,
      updatedAt: "Just now",
    };

    const updatedResult = await client.query(
      `UPDATE mentor_projects
       SET status = $1,
           issues = $2,
           show_issues_button = $3,
           updated_at = NOW()::text
       WHERE id = $4
       RETURNING *`,
      [
        updates.status,
        JSON.stringify(updates.issues),
        updates.showIssuesButton,
        projectId,
      ],
    );
    await client.query("COMMIT");
    return {
      issue: updatedIssue,
      project: normalizeProjectRow(updatedResult.rows[0]),
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export default {
  INITIAL_SEED_PROJECTS,
  ensureMentorProjectsSchema,
  listMentorProjectsFromDb,
  getMentorProjectByIdFromDb,
  insertMentorProjectToDb,
  updateMentorProjectInDb,
  resolveIssueInDb,
};

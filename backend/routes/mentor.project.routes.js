import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// Curated Project Templates for Mentorship Tracks
const PROJECT_TEMPLATES = [
  {
    id: "tpl-ecommerce",
    title: "Full Stack E-Commerce Dashboard",
    description:
      "Build a comprehensive admin dashboard with React, Node.js, and PostgreSQL. Features include real-time inventory tracking, orders, and payment integrations.",
    content: `### Full Stack E-Commerce Dashboard

**Goal**: Build a complete e-commerce product catalog and analytics panel.

**Core Requirements**:
1. **Frontend**: Clean dashboard built with React + Tailwind CSS.
2. **Backend**: Node.js Express server connected to PostgreSQL.
3. **Database**: Implement schemas for Users, Products, Orders, and Category.
4. **Auth**: Setup JWT authentication with login/register.
5. **State Management**: Utilize Context API or Redux for shopping cart flow.

**Deliverables**:
- GitHub Repository link with both backend and frontend code.
- Live deployment URL (Vercel/Render).
- Comprehensive README documentation detailing setup and environment variables.
`,
  },
  {
    id: "tpl-analytics",
    title: "Real-time Analytics Panel",
    description:
      "Create a live monitoring system using WebSockets, React Query, and charting libraries.",
    content: `### Real-time Analytics Panel

**Goal**: Build an analytics application tracking streaming data updates.

**Core Requirements**:
1. **Data Visualization**: Recharts or Chart.js for beautiful analytics.
2. **WebSockets**: Live socket connection for state changes.
3. **Optimistic Updates**: React Query implementation for API transactions.

**Setup Instructions**:
- Clone frontend/backend seed templates.
- Configure MongoDB or PostgreSQL for metric storage.
`,
  },
  {
    id: "tpl-collaboration",
    title: "Team Task Management Workspace",
    description:
      "Design a Kanban-style workspace with real-time sync, task filters, and roles authorization.",
    content: `### Team Task Management Workspace

**Goal**: Develop a project workspace with drag-and-drop task items.

**Core Requirements**:
1. **Interactive Boards**: Columns for Backlog, In Progress, Review, and Done.
2. **Drag & Drop**: Utilize @dnd-kit/core or similar.
3. **Roles Management**: Admin, Board Owner, Contributor access.
`,
  },
  {
    id: "tpl-fintech",
    title: "Digital Banking & Payments Ledger",
    description:
      "Architect a double-entry ledger with biometric payments and statement exports.",
    content: `### Digital Banking & Payments Ledger

**Goal**: Implement real-time ledger accounting, transaction audit trails, and bank statement generation.

**Core Requirements**:
1. **Transaction Ledger**: ACID compliant double-entry transactions.
2. **Security**: RSA signature verification and encrypted payload transfers.
3. **Analytics**: High volume statement export in PDF and CSV format.
`,
  },
  {
    id: "tpl-ai",
    title: "Contextual AI Knowledge Assistant",
    description:
      "Create a RAG conversational assistant with vector similarity search and citations.",
    content: `### Contextual AI Knowledge Assistant

**Goal**: Develop a generative AI assistant that answers technical queries based on uploaded syllabus PDFs.

**Core Requirements**:
1. **Vector Embeddings**: Chunk documents and store in vector database.
2. **Semantic Search**: Fast cosine similarity retrieval.
3. **Streaming Chat**: Response tokens streamed with markdown rendering.
`,
  },
];

// In-memory persistent store for mentor projects
let projectsDatabase = [
  {
    id: "proj-1",
    title: "Course LMS",
    status: "active",
    progress: 82,
    students: 18,
    tasks: 26,
    deadline: "12 Aug",
    category: "EdTech",
    skills: ["React", "Node.js", "PostgreSQL"],
    type: "team",
    createdAt: new Date().toISOString(),
  },
  {
    id: "proj-2",
    title: "HR Management System",
    status: "risk",
    progress: 45,
    students: 12,
    tasks: 20,
    deadline: "Tomorrow",
    category: "Enterprise",
    skills: ["React", "FastAPI", "MongoDB"],
    type: "team",
    createdAt: new Date().toISOString(),
  },
];

// GET /templates or /project/templates (Templates discovery preserved for students and mentors)
router.get("/templates", (req, res) => {
  return res.status(200).json(PROJECT_TEMPLATES);
});

// GET / - List all projects
router.get("/", authMiddleware, (req, res) => {
  return res.status(200).json({
    success: true,
    data: projectsDatabase,
  });
});

// GET /:id - Get project by ID
router.get("/:id", authMiddleware, (req, res) => {
  if (req.params.id === "templates") {
    return res.status(200).json(PROJECT_TEMPLATES);
  }
  const project = projectsDatabase.find((p) => p.id === req.params.id);
  if (!project) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }
  return res.status(200).json({ success: true, data: project });
});

// POST / - Create a new project (Mentor/Admin only)
router.post("/", authMiddleware, roleMiddleware("mentor", "admin"), (req, res) => {
  try {
    const projectData = req.body || {};

    if (!projectData.title || typeof projectData.title !== "string" || !projectData.title.trim()) {
      return res.status(400).json({ success: false, message: "Project title is required" });
    }

    const allowedTypes = ["individual", "team"];
    if (projectData.type && !allowedTypes.includes(projectData.type)) {
      return res.status(400).json({ success: false, message: "Invalid project type. Must be 'individual' or 'team'" });
    }

    const newProject = {
      id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).substr(2, 5)}`,
      title: projectData.title.trim(),
      status: projectData.status || "active",
      progress: Number.isFinite(Number(projectData.progress)) ? Number(projectData.progress) : 0,
      students: Number.isFinite(Number(projectData.students)) ? Number(projectData.students) : 0,
      tasks: Number.isFinite(Number(projectData.tasks)) ? Number(projectData.tasks) : (Array.isArray(projectData.deliverables) ? projectData.deliverables.length : 5),
      deadline: projectData.deadline || projectData.endDate || "In 4 Weeks",
      category: projectData.category || "General",
      skills: Array.isArray(projectData.skills) ? projectData.skills : (Array.isArray(projectData.skillTags) ? projectData.skillTags : []),
      type: projectData.type || "individual",
      problemStatement: projectData.problemStatement || "",
      deliverables: Array.isArray(projectData.deliverables) ? projectData.deliverables : [],
      rubrics: Array.isArray(projectData.rubrics) ? projectData.rubrics : [],
      settings: typeof projectData.settings === "object" && projectData.settings !== null ? projectData.settings : {},
      createdBy: req.user?.id,
      createdAt: new Date().toISOString(),
    };

    projectsDatabase.unshift(newProject);

    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      project: newProject,
    });
  } catch (error) {
    console.error("Error creating project:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create project",
      error: error.message,
    });
  }
});

export default router;

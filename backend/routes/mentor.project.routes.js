import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
  INITIAL_SEED_PROJECTS,
  listMentorProjectsFromDb,
  getMentorProjectByIdFromDb,
  insertMentorProjectToDb,
  updateMentorProjectInDb,
  resolveIssueInDb,
} from "../models/mentorProject.model.js";

const router = express.Router();

// Curated Project Templates for Mentorship Tracks
export const PROJECT_TEMPLATES = [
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

// In-memory persistent store for mentor projects (initialized with seed data only in non-production)
let projectsDatabase = process.env.NODE_ENV === "production" ? [] : JSON.parse(JSON.stringify(INITIAL_SEED_PROJECTS));

// GET /templates or /project/templates (Templates discovery preserved for students and mentors)
router.get("/templates", (req, res) => {
  return res.status(200).json(PROJECT_TEMPLATES);
});

// GET / - List all projects
router.get("/", authMiddleware, async (req, res) => {
  try {
    const dbProjects = await listMentorProjectsFromDb();
    if (dbProjects !== null) {
      // Synchronize in-memory cache
      if (dbProjects.length > 0 || process.env.NODE_ENV === "production") {
        projectsDatabase = dbProjects;
      }
      return res.status(200).json({
        success: true,
        data: dbProjects,
      });
    }

    const isProduction = process.env.NODE_ENV === "production";
    return res.status(200).json({
      success: true,
      data: isProduction ? [] : projectsDatabase,
    });
  } catch (error) {
    console.error("Error listing mentor projects:", error);
    const isProduction = process.env.NODE_ENV === "production";
    return res.status(200).json({
      success: true,
      data: isProduction ? [] : projectsDatabase,
    });
  }
});

// GET /:id - Get project by ID
router.get("/:id", authMiddleware, async (req, res) => {
  if (req.params.id === "templates") {
    return res.status(200).json(PROJECT_TEMPLATES);
  }

  try {
    const dbProject = await getMentorProjectByIdFromDb(req.params.id);
    if (dbProject) {
      return res.status(200).json({ success: true, data: dbProject });
    }

    const project = projectsDatabase.find((p) => String(p.id) === String(req.params.id));
    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    return res.status(200).json({ success: true, data: project });
  } catch (error) {
    console.error("Error getting mentor project by ID:", error);
    const project = projectsDatabase.find((p) => String(p.id) === String(req.params.id));
    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    return res.status(200).json({ success: true, data: project });
  }
});

// POST / - Create a new project (Mentor/Admin only)
router.post("/", authMiddleware, roleMiddleware("mentor", "admin"), async (req, res) => {
  try {
    const projectData = req.body || {};

    if (!projectData.title || typeof projectData.title !== "string" || !projectData.title.trim()) {
      return res.status(400).json({ success: false, message: "Project title is required" });
    }

    const rawType = projectData.type || projectData.projectType;
    const allowedTypes = ["individual", "team"];
    if (rawType && !allowedTypes.includes(rawType)) {
      return res.status(400).json({ success: false, message: "Invalid project type. Must be 'individual' or 'team'" });
    }

    const projectType = rawType || "individual";
    const skillList = Array.isArray(projectData.skills)
      ? projectData.skills
      : Array.isArray(projectData.skillTags)
      ? projectData.skillTags
      : [];

    const newProject = {
      id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).substr(2, 5)}`,
      title: projectData.title.trim(),
      status: projectData.status || "active",
      progress: Number.isFinite(Number(projectData.progress)) ? Number(projectData.progress) : 0,
      students: Number.isFinite(Number(projectData.students)) ? Number(projectData.students) : 0,
      tasks: Number.isFinite(Number(projectData.tasks))
        ? Number(projectData.tasks)
        : Array.isArray(projectData.deliverables)
        ? projectData.deliverables.length
        : 5,
      deadline: projectData.deadline || projectData.submissionDeadline || projectData.endDate || "In 4 Weeks",
      updatedAt: "Just now",
      category: projectData.category || "General",
      techStack: skillList,
      skills: skillList,
      type: projectType,
      projectType: projectType,
      description: projectData.description || "",
      problemStatement: projectData.problemStatement || projectData.description || "",
      deliverables: Array.isArray(projectData.deliverables) ? projectData.deliverables : [],
      rubrics: Array.isArray(projectData.rubrics) ? projectData.rubrics : [],
      settings: typeof projectData.settings === "object" && projectData.settings !== null ? projectData.settings : {},
      issues: Array.isArray(projectData.issues) ? projectData.issues : [],
      milestones: Array.isArray(projectData.milestones) ? projectData.milestones : [],
      studentList: Array.isArray(projectData.studentList) ? projectData.studentList : [],
      avatars: Array.isArray(projectData.avatars) ? projectData.avatars : [],
      showIssuesButton: Boolean(projectData.showIssuesButton),
      createdBy: req.user?.id,
      createdAt: new Date().toISOString(),
    };

    // Save to PostgreSQL database
    const savedProject = await insertMentorProjectToDb(newProject);

    // Keep in-memory store in sync
    projectsDatabase.unshift(savedProject || newProject);

    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      project: savedProject || newProject,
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

// PATCH /:id/publish and POST /:id/publish - Publish a project (Mentor/Admin only)
const handlePublishProject = async (req, res) => {
  try {
    const { id } = req.params;

    // Check PostgreSQL
    let project = await getMentorProjectByIdFromDb(id);
    if (!project) {
      project = projectsDatabase.find((p) => String(p.id) === String(id));
    }

    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    const updates = {
      status: "published",
      updatedAt: "Just now",
    };

    // Persist to database
    const updatedInDb = await updateMentorProjectInDb(id, updates);

    // Update in-memory
    const memIndex = projectsDatabase.findIndex((p) => String(p.id) === String(id));
    if (memIndex !== -1) {
      projectsDatabase[memIndex] = {
        ...projectsDatabase[memIndex],
        ...updates,
      };
    }

    const resultProject = updatedInDb || { ...project, ...updates };

    return res.status(200).json({
      success: true,
      message: "Project published successfully",
      data: resultProject,
      project: resultProject,
    });
  } catch (error) {
    console.error("Error publishing project:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to publish project",
      error: error.message,
    });
  }
};

router.patch("/:id/publish", authMiddleware, roleMiddleware("mentor", "admin"), handlePublishProject);
router.post("/:id/publish", authMiddleware, roleMiddleware("mentor", "admin"), handlePublishProject);
router.put("/:id/publish", authMiddleware, roleMiddleware("mentor", "admin"), handlePublishProject);

// PATCH /:id - Update project details (Mentor/Admin only)
router.patch("/:id", authMiddleware, roleMiddleware("mentor", "admin"), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body || {};

    const updatedInDb = await updateMentorProjectInDb(id, updates);

    const memIndex = projectsDatabase.findIndex((p) => String(p.id) === String(id));
    if (memIndex !== -1) {
      projectsDatabase[memIndex] = {
        ...projectsDatabase[memIndex],
        ...updates,
      };
    }

    if (!updatedInDb && memIndex === -1) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Project updated successfully",
      data: updatedInDb || projectsDatabase[memIndex],
      project: updatedInDb || projectsDatabase[memIndex],
    });
  } catch (error) {
    console.error("Error updating project:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update project",
      error: error.message,
    });
  }
});

// PATCH /:projectId/issues/:issueId and POST /:projectId/issues/:issueId/resolve - Resolve project issue
const handleResolveIssue = async (req, res) => {
  try {
    const { projectId, issueId } = req.params;

    // 1. Attempt PostgreSQL persistence
    const dbResult = await resolveIssueInDb(projectId, issueId);

    // 2. Also update in-memory cache
    let memProject = projectsDatabase.find((p) => String(p.id) === String(projectId));
    let memIssue = null;
    if (memProject) {
      memProject.issues = (memProject.issues || []).map((iss) => {
        if (String(iss.id) === String(issueId)) {
          memIssue = {
            ...iss,
            resolved: true,
            status: "resolved",
            resolvedAt: new Date().toISOString(),
          };
          return memIssue;
        }
        return iss;
      });
      const unresolvedRemain = memProject.issues.some((i) => !i.resolved && i.status !== "resolved");
      memProject.showIssuesButton = unresolvedRemain;
      if (!unresolvedRemain && memProject.status === "risk") {
        memProject.status = "active";
      }
    }

    if (!dbResult && !memIssue) {
      return res.status(404).json({
        success: false,
        message: "Project or issue not found",
      });
    }

    const resolvedIssue = dbResult?.issue || memIssue;
    const finalProject = dbResult?.project || memProject;

    return res.status(200).json({
      success: true,
      message: "Issue marked as resolved successfully",
      issue: resolvedIssue,
      project: finalProject,
    });
  } catch (error) {
    console.error("Error resolving project issue:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to resolve project issue",
      error: error.message,
    });
  }
};

router.patch("/:projectId/issues/:issueId", authMiddleware, roleMiddleware("mentor", "admin"), handleResolveIssue);
router.post("/:projectId/issues/:issueId/resolve", authMiddleware, roleMiddleware("mentor", "admin"), handleResolveIssue);
router.put("/:projectId/issues/:issueId", authMiddleware, roleMiddleware("mentor", "admin"), handleResolveIssue);

export default router;

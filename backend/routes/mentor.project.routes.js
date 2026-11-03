import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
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

const projectStatuses = new Set([
  "active",
  "published",
  "draft",
  "completed",
  "risk",
  "archived",
]);

const getProjectAccess = (req) => ({
  userId: req.user?.id ?? req.user?.uid,
  isAdmin: req.user?.role === "admin",
});

const validateProjectFields = (data, { creating = false } = {}) => {
  if (creating && (!data.title || typeof data.title !== "string" || !data.title.trim())) {
    return "Project title is required";
  }
  if (data.title !== undefined && (typeof data.title !== "string" || !data.title.trim() || data.title.length > 255)) {
    return "Project title must be a non-empty string of at most 255 characters";
  }
  if (data.status !== undefined && !projectStatuses.has(data.status)) {
    return "Invalid project status";
  }
  if (data.type !== undefined && !["individual", "team"].includes(data.type)) {
    return "Invalid project type. Must be 'individual' or 'team'";
  }
  if (data.projectType !== undefined && !["individual", "team"].includes(data.projectType)) {
    return "Invalid project type. Must be 'individual' or 'team'";
  }
  if (data.progress !== undefined && (!Number.isInteger(data.progress) || data.progress < 0 || data.progress > 100)) {
    return "Project progress must be an integer from 0 to 100";
  }
  for (const field of ["students", "tasks"]) {
    if (data[field] !== undefined && (!Number.isInteger(data[field]) || data[field] < 0)) {
      return `${field} must be a non-negative integer`;
    }
  }
  for (const field of ["description", "problemStatement", "category", "deadline"]) {
    if (data[field] !== undefined && typeof data[field] !== "string") {
      return `${field} must be a string`;
    }
  }
  for (const field of ["skills", "skillTags", "techStack", "deliverables", "rubrics", "issues", "milestones", "studentList", "avatars"]) {
    if (data[field] !== undefined && !Array.isArray(data[field])) {
      return `${field} must be an array`;
    }
  }
  for (const field of ["settings", "teamSize"]) {
    if (data[field] !== undefined && (!data[field] || typeof data[field] !== "object" || Array.isArray(data[field]))) {
      return `${field} must be an object`;
    }
  }
  return null;
};

const getProjectSettings = (projectData) => ({
  ...(projectData.settings || {}),
  ...(projectData.visibility !== undefined && { visibility: projectData.visibility }),
  ...(projectData.teamSize !== undefined && { teamSize: projectData.teamSize }),
  ...(projectData.allowStudentInvitations !== undefined && {
    allowStudentInvitations: projectData.allowStudentInvitations,
  }),
  ...(projectData.mentorApprovalRequired !== undefined && {
    mentorApprovalRequired: projectData.mentorApprovalRequired,
  }),
  ...(projectData.allowLateSubmission !== undefined && {
    allowLateSubmission: projectData.allowLateSubmission,
  }),
  ...(projectData.aiReview !== undefined && { aiReview: projectData.aiReview }),
  ...(projectData.allowResubmission !== undefined && {
    allowResubmission: projectData.allowResubmission,
  }),
  ...(projectData.certificateEligible !== undefined && {
    certificateEligible: projectData.certificateEligible,
  }),
  ...(projectData.publicLeaderboard !== undefined && {
    publicLeaderboard: projectData.publicLeaderboard,
  }),
  ...(projectData.maxAttempts !== undefined && { maxAttempts: projectData.maxAttempts }),
});

// GET /templates or /project/templates (Templates discovery preserved for students and mentors)
router.get("/templates", (req, res) => {
  return res.status(200).json(PROJECT_TEMPLATES);
});

// GET / - List all projects
router.get("/", authMiddleware, roleMiddleware("mentor", "admin"), async (req, res) => {
  try {
    const dbProjects = await listMentorProjectsFromDb(getProjectAccess(req));
    return res.status(200).json({
      success: true,
      data: dbProjects,
    });
  } catch (error) {
    console.error("Error listing mentor projects:", error);
    return res.status(500).json({ success: false, message: "Failed to load projects" });
  }
});

// GET /:id - Get project by ID
router.get("/:id", authMiddleware, roleMiddleware("mentor", "admin"), async (req, res) => {
  if (req.params.id === "templates") {
    return res.status(200).json(PROJECT_TEMPLATES);
  }

  try {
    const dbProject = await getMentorProjectByIdFromDb(req.params.id, getProjectAccess(req));
    if (dbProject) {
      return res.status(200).json({ success: true, data: dbProject });
    }

    return res.status(404).json({ success: false, message: "Project not found" });
  } catch (error) {
    console.error("Error getting mentor project by ID:", error);
    return res.status(500).json({ success: false, message: "Failed to load project" });
  }
});

// POST / - Create a new project (Mentor/Admin only)
router.post("/", authMiddleware, roleMiddleware("mentor", "admin"), async (req, res) => {
  try {
    const projectData = req.body || {};
    const validationError = validateProjectFields(projectData, { creating: true });
    if (validationError) return res.status(400).json({ success: false, message: validationError });
    const rawType = projectData.type || projectData.projectType;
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
      progress: projectData.progress ?? 0,
      students: projectData.students ?? 0,
      tasks: projectData.tasks ?? projectData.deliverables?.length ?? 0,
      deadline: projectData.deadline || projectData.submissionDeadline || projectData.endDate || "In 4 Weeks",
      updatedAt: new Date().toISOString(),
      category: projectData.category || "General",
      techStack: skillList,
      skills: skillList,
      type: projectType,
      projectType: projectType,
      description: projectData.description || "",
      problemStatement: projectData.problemStatement || projectData.description || "",
      deliverables: Array.isArray(projectData.deliverables) ? projectData.deliverables : [],
      rubrics: Array.isArray(projectData.rubrics) ? projectData.rubrics : [],
      settings: getProjectSettings(projectData),
      issues: Array.isArray(projectData.issues) ? projectData.issues : [],
      milestones: Array.isArray(projectData.milestones) ? projectData.milestones : [],
      studentList: Array.isArray(projectData.studentList) ? projectData.studentList : [],
      avatars: Array.isArray(projectData.avatars) ? projectData.avatars : [],
      showIssuesButton: Boolean(projectData.showIssuesButton),
      createdBy: req.user?.id ?? req.user?.uid,
      createdAt: new Date().toISOString(),
    };

    const savedProject = await insertMentorProjectToDb(newProject);
    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      project: savedProject,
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
    const access = getProjectAccess(req);
    const project = await getMentorProjectByIdFromDb(id, access);
    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    const updates = {
      status: "published",
      updatedAt: "Just now",
    };

    const resultProject = await updateMentorProjectInDb(id, updates, access);
    if (!resultProject) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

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
    const validationError = validateProjectFields(updates);
    if (validationError) return res.status(400).json({ success: false, message: validationError });
    const access = getProjectAccess(req);
    const updatePayload = { ...updates };
    if (updates.projectType !== undefined) updatePayload.type = updates.projectType;
    if (updates.techStack !== undefined && updates.skills === undefined) updatePayload.skills = updates.techStack;
    if (Object.keys(getProjectSettings(updates)).length > 0) {
      updatePayload.settings = getProjectSettings(updates);
    }
    const updatedInDb = await updateMentorProjectInDb(id, updatePayload, access);
    if (!updatedInDb) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Project updated successfully",
      data: updatedInDb,
      project: updatedInDb,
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

    const dbResult = await resolveIssueInDb(projectId, issueId, getProjectAccess(req));
    if (!dbResult) {
      return res.status(404).json({
        success: false,
        message: "Project or issue not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Issue marked as resolved successfully",
      issue: dbResult.issue,
      project: dbResult.project,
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

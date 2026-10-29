import api from "../../../services/api";

export const projectCreationService = {
  // GET /api/v1/projects - List all mentor projects
  fetchProjects: async () => {
    try {
      const response = await api.get("/v1/projects");
      return response.data;
    } catch (error) {
      console.error("Failed to fetch mentor projects:", error);
      throw error;
    }
  },

  // GET /api/v1/projects/:id - Get project by ID
  fetchProjectById: async (id) => {
    try {
      const response = await api.get(`/v1/projects/${id}`);
      return response.data;
    } catch (error) {
      console.error(`Failed to fetch project ${id}:`, error);
      throw error;
    }
  },

  // POST /api/v1/projects - Create a new project
  createProject: async (projectData) => {
    try {
      const response = await api.post("/v1/projects", projectData);
      return response.data;
    } catch (error) {
      console.error("Backend project creation failed:", error.response?.data || error.message);
      throw error;
    }
  },

  // PATCH /api/v1/projects/:id/publish - Publish a project
  publishProject: async (id) => {
    try {
      const response = await api.patch(`/v1/projects/${id}/publish`);
      return response.data;
    } catch (error) {
      console.error(`Failed to publish project ${id}:`, error.response?.data || error.message);
      throw error;
    }
  },

  // PATCH /api/v1/projects/:id - Update project details
  updateProject: async (id, updateData) => {
    try {
      const response = await api.patch(`/v1/projects/${id}`, updateData);
      return response.data;
    } catch (error) {
      console.error(`Failed to update project ${id}:`, error.response?.data || error.message);
      throw error;
    }
  },

  // PATCH /api/v1/projects/:projectId/issues/:issueId - Resolve project blocker/issue
  resolveIssue: async (projectId, issueId) => {
    try {
      const response = await api.patch(`/v1/projects/${projectId}/issues/${issueId}`);
      return response.data;
    } catch (error) {
      console.error(`Failed to resolve issue ${issueId} on project ${projectId}:`, error.response?.data || error.message);
      throw error;
    }
  },

  // GET /api/v1/skills
  fetchSkills: async () => {
    try {
      const response = await api.get("/v1/skills");
      return response.data;
    } catch (error) {
      console.warn("Backend skills API failed. Using default skills list.", error);
      return [
        "React", "Node.js", "MongoDB", "Express", "TypeScript", 
        "Tailwind CSS", "PostgreSQL", "Next.js", "GraphQL", 
        "Docker", "Python", "Flask", "Django", "AWS", 
        "Figma", "UI/UX", "Git", "Redux", "SQL", "Jest"
      ];
    }
  },

  // GET /api/v1/project/templates - Curated Curriculum Templates Catalog
  fetchTemplates: async () => {
    try {
      const response = await api.get("/v1/project/templates");
      return response.data;
    } catch (error) {
      console.error("Backend project templates API failed:", error);
      throw error;
    }
  }
};

export default projectCreationService;

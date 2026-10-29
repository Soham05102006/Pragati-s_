import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import {
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  Users,
  Code,
  Calendar,
  Send,
  Wrench,
  Check,
  BookOpen,
  ExternalLink,
  RefreshCw,
  Loader,
} from "lucide-react";

import StatisticsCard from "../components/StatisticsCard";
import ProjectProgressOverview from "../components/ProjectProgressOverview";
import RecentActivityFeed from "../components/RecentActivityFeed";
import FilterBar from "../components/FilterBar";
import ProjectCard from "../components/ProjectCard";
import UpcomingDeadlinesTimeline from "../components/UpcomingDeadlinesTimeline";
import MentorResourcesSection from "../components/MentorResourcesSection";
import projectCreationService from "../services/projectCreationService";

export default function ProjectsDashboard() {
  const navigate = useNavigate();
  const location = useLocation();

  // State
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [activeTab, setActiveTab] = useState("All");
  const [sortOption, setSortOption] = useState("Priority");

  // Modals state
  const [viewingProject, setViewingProject] = useState(null);
  const [issuesProject, setIssuesProject] = useState(null);
  const [editingProject, setEditingProject] = useState(null);

  // Catalog modal state
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [catalogTemplates, setCatalogTemplates] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState(null);

  const loadProjects = async () => {
    try {
      setLoading(true);
      setFetchError(null);
      const res = await projectCreationService.fetchProjects();
      if (res && res.success && Array.isArray(res.data)) {
        setProjects(res.data);
      } else if (Array.isArray(res)) {
        setProjects(res);
      } else {
        setProjects([]);
      }
    } catch (err) {
      console.error("Error loading mentor projects from server:", err);
      setFetchError(
        err?.response?.data?.message ||
          "Unable to load latest projects from server. Please try again."
      );
      setProjects([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleOpenCatalog = async () => {
    setCatalogModalOpen(true);
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const templates = await projectCreationService.fetchTemplates();
      setCatalogTemplates(Array.isArray(templates) ? templates : []);
    } catch (err) {
      console.error("Failed to load catalog templates:", err);
      setCatalogError("Failed to load catalog templates. Please try again.");
    } finally {
      setCatalogLoading(false);
    }
  };

  // Automatically open project detail modal when arriving from search navigation or creation
  useEffect(() => {
    if (location.state?.newProjectId || location.state?.projectId) {
      const targetId = location.state.newProjectId || location.state.projectId;
      const match = projects.find(
        (p) => String(p.id) === String(targetId)
      );
      if (match) {
        setViewingProject(match);
      } else if (location.state.newProjectTitle || location.state.projectTitle) {
        const titleToFind = (location.state.newProjectTitle || location.state.projectTitle).toLowerCase();
        const titleMatch = projects.find(
          (p) => p.title.toLowerCase() === titleToFind
        );
        if (titleMatch) {
          setViewingProject(titleMatch);
        }
      }
    }
  }, [location.state?.newProjectId, location.state?.projectId, location.state?.newProjectTitle, location.state?.projectTitle, projects]);

  // Dynamic statistics
  const stats = useMemo(() => {
    const total = projects.length;
    const active = projects.filter((p) => p.status === "active").length;
    const completed = projects.filter((p) => p.status === "completed").length;
    const risk = projects.filter((p) => p.status === "risk").length;
    const avgProgress =
      total > 0
        ? Math.round(
            projects.reduce((acc, curr) => acc + curr.progress, 0) / total
          )
        : 0;
    return { total, active, completed, risk, avgProgress };
  }, [projects]);

  // Tab counts
  const tabCounts = useMemo(() => {
    return {
      All: projects.length,
      Active: projects.filter((p) => p.status === "active").length,
      Completed: projects.filter((p) => p.status === "completed").length,
      "At Risk": projects.filter((p) => p.status === "risk").length,
      "Recently Updated": projects.filter((p) =>
        Boolean(p.updatedAt && String(p.updatedAt).includes("ago"))
      ).length,
    };
  }, [projects]);

  // Filter & Sort
  const filteredProjects = useMemo(() => {
    let result = [...projects];

    // Filter by tab
    if (activeTab === "Active") {
      result = result.filter((p) => p.status === "active");
    } else if (activeTab === "Completed") {
      result = result.filter((p) => p.status === "completed");
    } else if (activeTab === "At Risk") {
      result = result.filter((p) => p.status === "risk");
    } else if (activeTab === "Recently Updated") {
      result = result.filter((p) => Boolean(p.updatedAt && String(p.updatedAt).includes("ago")));
    }

    // Sort
    result.sort((a, b) => {
      if (sortOption === "Priority") {
        const order = { risk: 0, active: 1, completed: 2 };
        if (order[a.status] !== order[b.status]) {
          return order[a.status] - order[b.status];
        }
        return a.progress - b.progress;
      }
      if (sortOption === "Progress (High to Low)") {
        return b.progress - a.progress;
      }
      if (sortOption === "Progress (Low to High)") {
        return a.progress - b.progress;
      }
      if (sortOption === "Deadline") {
        if (a.deadline === "Tomorrow") return -1;
        if (b.deadline === "Tomorrow") return 1;
        return a.deadline.localeCompare(b.deadline);
      }
      if (sortOption === "Title (A-Z)") {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });

    return result;
  }, [projects, activeTab, sortOption]);

  // Handlers
  const handleExportData = () => {
    try {
      const headers = [
        "Project ID",
        "Project Title",
        "Category",
        "Status",
        "Progress (%)",
        "Students Enrolled",
        "Total Tasks",
        "Deadline",
        "Last Updated",
      ];
      const rows = projects.map((p) => [
        `"${p.id}"`,
        `"${p.title.replace(/"/g, '""')}"`,
        `"${p.category || 'General'}"`,
        `"${p.status.toUpperCase()}"`,
        p.progress,
        p.students,
        p.tasks,
        `"${p.deadline}"`,
        `"${p.updatedAt}"`,
      ]);

      const csvContent =
        "data:text/csv;charset=utf-8," +
        [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `pragati_mentor_projects_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Projects report exported to CSV successfully!");
    } catch (err) {
      toast.error("Failed to export project dataset");
    }
  };

  const handleToggleStatus = async (project) => {
    const nextStatus =
      project.status === "active"
        ? "completed"
        : project.status === "completed"
        ? "risk"
        : "active";

    try {
      await projectCreationService.updateProject(project.id, {
        status: nextStatus,
        showIssuesButton: nextStatus === "risk",
        progress: nextStatus === "completed" ? 100 : project.progress,
      });
    } catch (err) {
      console.warn("Could not sync status change with server:", err);
    }

    setProjects((prev) =>
      prev.map((p) =>
        String(p.id) === String(project.id)
          ? {
              ...p,
              status: nextStatus,
              showIssuesButton: nextStatus === "risk",
              progress: nextStatus === "completed" ? 100 : p.progress,
            }
          : p
      )
    );

    toast.success(`Project "${project.title}" marked as ${nextStatus.toUpperCase()}`);
  };

  const handleDeleteProject = async (project) => {
    try {
      await projectCreationService.updateProject(project.id, { status: "archived" });
    } catch (err) {
      console.warn("Could not archive project on server:", err);
    }
    setProjects((prev) => prev.filter((p) => String(p.id) !== String(project.id)));
    toast.success(`Project "${project.title}" archived successfully`);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingProject) return;

    try {
      await projectCreationService.updateProject(editingProject.id, editingProject);
    } catch (err) {
      console.warn("Could not sync edit with server:", err);
    }

    setProjects((prev) =>
      prev.map((p) => (String(p.id) === String(editingProject.id) ? editingProject : p))
    );
    toast.success(`Project "${editingProject.title}" updated successfully!`);
    setEditingProject(null);
  };

  const handleResolveIssue = async (issueId) => {
    if (!issuesProject) return;

    try {
      const response = await projectCreationService.resolveIssue(issuesProject.id, issueId);

      const updatedIssues = (issuesProject.issues || []).map((iss) =>
        String(iss.id) === String(issueId)
          ? { ...iss, resolved: true, status: "resolved" }
          : iss
      );

      const unresolvedRemain = updatedIssues.some((i) => !i.resolved && i.status !== "resolved");
      const updatedProject = {
        ...issuesProject,
        ...(response?.project || {}),
        issues: updatedIssues,
        showIssuesButton: unresolvedRemain,
        status: !unresolvedRemain && issuesProject.status === "risk" ? "active" : issuesProject.status,
      };

      setIssuesProject(updatedProject);
      setProjects((prev) =>
        prev.map((p) => (String(p.id) === String(issuesProject.id) ? updatedProject : p))
      );

      toast.success("Issue marked as resolved!");
    } catch (error) {
      console.error("Error resolving issue on server:", error);
      toast.error(error.response?.data?.message || "Failed to resolve issue on server.");
    }
  };

  return (
    <div className="min-h-screen bg-[#f9f9ff] p-4 sm:p-6 space-y-8">
      {/* ================= HEADER ================= */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#141b2b]">Projects</h1>
          <p className="text-gray-500 mt-1">
            Manage and track all mentorship project initiatives.
          </p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleExportData}
            className="
              px-5
              py-2.5
              rounded-xl
              border
              border-gray-200
              bg-white
              hover:bg-gray-50
              text-[#141b2b]
              font-medium
              shadow-sm
              transition
              flex items-center gap-2
            "
          >
            <Download className="w-4 h-4 text-gray-600" />
            <span>Export Data</span>
          </button>

          <button
            onClick={() => navigate("/mentor/projects/create")}
            className="
              px-5
              py-2.5
              rounded-xl
              bg-[#004ac6]
              text-white
              font-medium
              hover:bg-blue-700
              shadow-sm
              transition
              flex items-center gap-2
            "
          >
            <Plus className="w-4 h-4" />
            <span>+ New Project</span>
          </button>
        </div>
      </div>

      {/* ================= STATISTICS ================= */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
        <StatisticsCard
          type="total"
          title="TOTAL PROJECTS"
          value={String(stats.total)}
          trend="+4"
          trendColor="text-green-600"
        />

        <StatisticsCard
          type="active"
          title="ACTIVE"
          value={String(stats.active)}
          trend={`${stats.total ? Math.round((stats.active / stats.total) * 100) : 0}%`}
          trendColor="text-gray-600"
        />

        <StatisticsCard
          type="completed"
          title="COMPLETED"
          value={String(stats.completed)}
          trend="+18%"
          trendColor="text-green-600"
        />

        <StatisticsCard
          type="risk"
          title="AT RISK"
          value={String(stats.risk)}
          trend={stats.risk > 0 ? `-${stats.risk}` : "0"}
          trendColor={stats.risk > 0 ? "text-red-600" : "text-gray-500"}
        />

        <StatisticsCard
          type="progress"
          title="AVG PROGRESS"
          value={`${stats.avgProgress}%`}
          trend="+6%"
          trendColor="text-green-600"
        />
      </section>

      {/* ================= OVERVIEW + ACTIVITY ================= */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <ProjectProgressOverview />
        </div>

        <RecentActivityFeed />
      </section>

      {/* ================= FILTER & SORT ================= */}
      <FilterBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        sortOption={sortOption}
        onSortChange={setSortOption}
        counts={tabCounts}
      />

      {/* ================= PROJECTS + SIDEBAR ================= */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT SIDE - PROJECTS GRID */}
        <div className="xl:col-span-9">
          {loading ? (
            <div className="bg-white rounded-3xl border border-gray-100 p-16 text-center shadow-sm flex flex-col items-center justify-center space-y-3 min-h-[300px]">
              <Loader className="w-8 h-8 text-[#004ac6] animate-spin" />
              <p className="text-sm font-medium text-gray-500">Loading projects...</p>
            </div>
          ) : fetchError ? (
            <div className="bg-white rounded-3xl border border-red-100 p-12 text-center shadow-sm space-y-4">
              <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-800">
                  Failed to Load Projects
                </h3>
                <p className="text-gray-500 max-w-md mx-auto mt-2 text-sm">
                  {fetchError}
                </p>
              </div>
              <button
                onClick={loadProjects}
                className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 bg-[#004ac6] text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition shadow-sm cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry</span>
              </button>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center shadow-sm">
              <div className="w-16 h-16 bg-blue-50 text-[#004ac6] rounded-full flex items-center justify-center mx-auto mb-4">
                <Code className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-gray-800">
                {projects.length === 0
                  ? "No Projects Found"
                  : `No ${activeTab !== "All" ? activeTab : ""} Projects Found`}
              </h3>
              <p className="text-gray-500 max-w-md mx-auto mt-2 text-sm">
                {projects.length === 0
                  ? "You have not created any mentorship projects yet. Get started by creating your first project."
                  : "There are no projects matching this filter criteria. Try selecting another tab or create a new project."}
              </p>
              {projects.length === 0 ? (
                <button
                  onClick={() => navigate("/mentor/projects/create")}
                  className="mt-5 px-5 py-2.5 bg-[#004ac6] text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ New Project</span>
                </button>
              ) : (
                <button
                  onClick={() => setActiveTab("All")}
                  className="mt-5 px-4 py-2 bg-[#004ac6] text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onView={(p) => setViewingProject(p)}
                  onViewIssues={(p) => setIssuesProject(p)}
                  onAnalytics={(p) =>
                    navigate(`/mentor/analytics?projectId=${encodeURIComponent(p.id)}&context=project`, {
                      state: {
                        contextType: "project",
                        projectId: p.id,
                        projectTitle: p.title,
                      },
                    })
                  }
                  onEdit={(p) => setEditingProject({ ...p })}
                  onToggleStatus={handleToggleStatus}
                  onDelete={handleDeleteProject}
                />
              ))}
            </div>
          )}
        </div>

        {/* RIGHT SIDE - DEADLINES & RESOURCES */}
        <div className="xl:col-span-3 space-y-6">
          <UpcomingDeadlinesTimeline />
          <MentorResourcesSection onBrowseCatalog={handleOpenCatalog} />
        </div>
      </section>

      {/* ================= MODAL: VIEW DETAILS ================= */}
      {viewingProject && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-start justify-between border-b pb-4">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-bold text-[#141b2b]">
                    {viewingProject.title}
                  </h2>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      viewingProject.status === "active"
                        ? "bg-green-100 text-green-700"
                        : viewingProject.status === "risk"
                        ? "bg-orange-100 text-orange-700"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {viewingProject.status.toUpperCase()}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Category: <span className="font-semibold">{viewingProject.category}</span> | Updated: {viewingProject.updatedAt}
                </p>
              </div>

              <button
                onClick={() => setViewingProject(null)}
                className="text-gray-400 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Description */}
            <div className="mt-5">
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                Overview
              </h4>
              <p className="text-gray-700 text-sm leading-relaxed">
                {viewingProject.description}
              </p>
            </div>

            {/* Tech Stack */}
            {viewingProject.techStack && (
              <div className="mt-5">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  Technology Stack
                </h4>
                <div className="flex flex-wrap gap-2">
                  {viewingProject.techStack.map((tech) => (
                    <span
                      key={tech}
                      className="px-3 py-1 bg-blue-50 text-[#004ac6] text-xs font-semibold rounded-lg border border-blue-100"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Progress & Stats */}
            <div className="mt-6 bg-gray-50 p-4 rounded-2xl border border-gray-100 grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-xs text-gray-500">Progress</p>
                <p className="text-xl font-bold text-[#004ac6] mt-1">
                  {viewingProject.progress}%
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Tasks Completed</p>
                <p className="text-xl font-bold text-gray-800 mt-1">
                  {viewingProject.tasks}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Target Deadline</p>
                <p className="text-xl font-bold text-gray-800 mt-1">
                  {viewingProject.deadline}
                </p>
              </div>
            </div>

            {/* Milestones */}
            {viewingProject.milestones && (
              <div className="mt-6">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                  Project Milestones
                </h4>
                <div className="space-y-2">
                  {viewingProject.milestones.map((m, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-xl text-sm"
                    >
                      <span
                        className={`font-medium ${
                          m.completed ? "text-gray-700" : "text-gray-500"
                        }`}
                      >
                        {m.name}
                      </span>
                      {m.completed ? (
                        <span className="flex items-center gap-1 text-xs font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Done
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs font-semibold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                          <Clock className="w-3.5 h-3.5" /> Pending
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Enrolled Students */}
            {viewingProject.studentList && (
              <div className="mt-6">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                  Assigned Team ({viewingProject.studentList.length} Students)
                </h4>
                <div className="space-y-2">
                  {viewingProject.studentList.map((stu, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-xl text-sm"
                    >
                      <div>
                        <p className="font-semibold text-gray-800">{stu.name}</p>
                        <p className="text-xs text-gray-500">{stu.role} • {stu.email}</p>
                      </div>
                      <span className="text-xs font-bold text-[#004ac6]">
                        {stu.progress}% contribution
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="mt-8 pt-4 border-t flex items-center justify-end gap-3">
              <button
                onClick={() => setViewingProject(null)}
                className="px-5 py-2.5 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-100 font-medium text-sm transition"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const proj = viewingProject;
                  setViewingProject(null);
                  navigate(`/mentor/analytics?projectId=${encodeURIComponent(proj.id)}&context=project`, {
                    state: {
                      contextType: "project",
                      projectId: proj.id,
                      projectTitle: proj.title,
                    },
                  });
                }}
                className="px-5 py-2.5 rounded-xl bg-[#004ac6] text-white hover:bg-blue-700 font-medium text-sm transition"
              >
                Open Analytics
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: VIEW ISSUES / BLOCKERS ================= */}
      {issuesProject && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-red-100 max-h-[90vh] overflow-y-auto p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-start justify-between border-b pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-red-100 flex items-center justify-center text-red-600">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Project Blockers & Issues
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {issuesProject.title} • {issuesProject.issues ? issuesProject.issues.filter(i => !i.resolved).length : 0} Unresolved Blockers
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIssuesProject(null)}
                className="text-gray-400 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Notice */}
            <div className="mt-4 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>
                These blockers are impacting team sprint delivery. Mentors can take action to unblock students or mark items resolved after sync.
              </span>
            </div>

            {/* Issue List */}
            <div className="mt-6 space-y-4">
              {(issuesProject.issues || []).map((issue) => (
                <div
                  key={issue.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    issue.resolved
                      ? "bg-gray-50 border-gray-200 opacity-60"
                      : "bg-white border-red-100 shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-gray-900 text-sm">
                          {issue.title}
                        </h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            issue.severity === "Critical"
                              ? "bg-red-100 text-red-700"
                              : issue.severity === "High"
                              ? "bg-orange-100 text-orange-700"
                              : "bg-yellow-100 text-yellow-800"
                          }`}
                        >
                          {issue.severity}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                        {issue.description}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-2">
                        Assigned To: <strong className="text-gray-600">{issue.assignedTo}</strong>
                      </p>
                    </div>

                    <div className="shrink-0">
                      {issue.resolved ? (
                        <span className="flex items-center gap-1 text-xs font-semibold text-green-600 bg-green-50 px-3 py-1 rounded-full">
                          <Check className="w-3.5 h-3.5" /> Resolved
                        </span>
                      ) : (
                        <button
                          onClick={() => handleResolveIssue(issue.id)}
                          className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Mark Resolved
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Mentor Actions Footer */}
            <div className="mt-8 pt-4 border-t flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    toast.success("Reminder broadcasted to project team via portal notification!");
                  }}
                  className="px-4 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5 text-blue-600" />
                  Broadcast Reminder
                </button>
                <button
                  onClick={() => {
                    navigate("/mentor/slots");
                  }}
                  className="px-4 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-purple-600" />
                  Schedule Emergency Sync
                </button>
              </div>

              <button
                onClick={() => setIssuesProject(null)}
                className="px-5 py-2.5 rounded-xl bg-gray-900 text-white hover:bg-black text-xs font-semibold transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: EDIT PROJECT ================= */}
      {editingProject && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-gray-100 p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-4 mb-5">
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-[#004ac6]" />
                <h2 className="text-xl font-bold text-gray-900">Edit Project</h2>
              </div>
              <button
                onClick={() => setEditingProject(null)}
                className="text-gray-400 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Project Title
                </label>
                <input
                  type="text"
                  required
                  value={editingProject.title}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, title: e.target.value })
                  }
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:border-[#004ac6] focus:ring-1 focus:ring-[#004ac6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Status
                  </label>
                  <select
                    value={editingProject.status}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        status: e.target.value,
                        showIssuesButton: e.target.value === "risk",
                      })
                    }
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:border-[#004ac6]"
                  >
                    <option value="active">Active</option>
                    <option value="risk">At Risk</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Progress (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={editingProject.progress}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        progress: Number(e.target.value),
                      })
                    }
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:border-[#004ac6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Deadline
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProject.deadline}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        deadline: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:border-[#004ac6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Tasks Count
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editingProject.tasks}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        tasks: Number(e.target.value),
                      })
                    }
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:border-[#004ac6]"
                  />
                </div>
              </div>

              <div className="pt-4 border-t flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="px-5 py-2.5 border border-gray-200 text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#004ac6] hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition shadow-sm"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: BROWSE CATALOG / CURRICULUM TEMPLATES ================= */}
      {catalogModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-start justify-between border-b pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-100 flex items-center justify-center text-[#004ac6]">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Curriculum & Project Catalog
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Browse curated project templates and training curriculum modules for student cohorts.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setCatalogModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content state */}
            {catalogLoading ? (
              <div className="py-16 text-center space-y-3">
                <Loader className="w-8 h-8 text-[#004ac6] animate-spin mx-auto" />
                <p className="text-sm font-medium text-gray-500">Loading catalog templates from server...</p>
              </div>
            ) : catalogError ? (
              <div className="py-12 text-center space-y-4">
                <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <p className="text-sm text-red-600 font-medium">{catalogError}</p>
                <button
                  onClick={handleOpenCatalog}
                  className="px-4 py-2 bg-[#004ac6] text-white rounded-xl text-xs font-semibold hover:bg-blue-700 transition cursor-pointer"
                >
                  Retry Loading Catalog
                </button>
              </div>
            ) : catalogTemplates.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <Code className="w-10 h-10 text-gray-400 mx-auto" />
                <p className="text-sm text-gray-600 font-medium">No curriculum templates currently available in the catalog.</p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {catalogTemplates.map((template) => (
                  <div
                    key={template.id}
                    className="p-5 rounded-2xl border border-gray-200 bg-white hover:border-blue-200 hover:shadow-md transition-all space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <h4 className="font-bold text-gray-900 text-base">
                        {template.title}
                      </h4>
                      <span className="self-start sm:self-auto text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#004ac6] border border-blue-100">
                        {template.id}
                      </span>
                    </div>

                    <p className="text-xs text-gray-600 leading-relaxed">
                      {template.description}
                    </p>

                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                      <span className="text-[11px] text-gray-400">
                        Curriculum Template • Ready to assign
                      </span>
                      <button
                        onClick={() => {
                          setCatalogModalOpen(false);
                          navigate("/mentor/projects/create", {
                            state: {
                              templateId: template.id,
                              templateTitle: template.title,
                              templateDescription: template.description,
                              templateContent: template.content,
                            },
                          });
                        }}
                        className="px-3.5 py-1.5 bg-[#004ac6] hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Use Template
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Footer */}
            <div className="mt-8 pt-4 border-t flex items-center justify-between">
              <button
                onClick={() => {
                  setCatalogModalOpen(false);
                  navigate("/mentor/courses");
                }}
                className="px-4 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#004ac6]" />
                Browse Training Courses
              </button>
              <button
                onClick={() => setCatalogModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-gray-900 text-white hover:bg-black text-xs font-semibold transition cursor-pointer"
              >
                Close Catalog
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
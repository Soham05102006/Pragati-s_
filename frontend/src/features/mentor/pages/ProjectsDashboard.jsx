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
} from "lucide-react";

import StatisticsCard from "../components/StatisticsCard";
import ProjectProgressOverview from "../components/ProjectProgressOverview";
import RecentActivityFeed from "../components/RecentActivityFeed";
import FilterBar from "../components/FilterBar";
import ProjectCard from "../components/ProjectCard";
import UpcomingDeadlinesTimeline from "../components/UpcomingDeadlinesTimeline";
import MentorResourcesSection from "../components/MentorResourcesSection";

const INITIAL_PROJECTS = [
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
    description:
      "A complete Learning Management System featuring interactive video playback, course progress tracking, and student peer review assignments.",
    avatars: [
      "https://i.pravatar.cc/100?img=1",
      "https://i.pravatar.cc/100?img=2",
      "https://i.pravatar.cc/100?img=3",
    ],
    showIssuesButton: false,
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
      },
      {
        id: "iss-2",
        title: "Payroll Calculation Edge Case on Overtime",
        severity: "High",
        assignedTo: "Priya Patel",
        description: "Overtime hour multipliers fail when weekend shifts exceed 8 consecutive hours.",
        resolved: false,
      },
      {
        id: "iss-3",
        title: "Database Migration Review Blocked",
        severity: "Medium",
        assignedTo: "Amit Verma",
        description: "2 team members pending PR review approvals before running Alembic migrations.",
        resolved: false,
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
    description:
      "Context-aware AI tutor chatbot designed to assist students with live programming assignments and syllabus queries.",
    avatars: [
      "https://i.pravatar.cc/100?img=33",
      "https://i.pravatar.cc/100?img=42",
      "https://i.pravatar.cc/100?img=45",
    ],
    showIssuesButton: false,
    milestones: [
      { name: "RAG Vector Store Setup", completed: true },
      { name: "Streaming Chat UI", completed: true },
      { name: "Rate Limiting & Safety Filter", completed: false },
    ],
    studentList: [
      { name: "Vikram Malhotra", role: "AI Engineer", email: "vikram@pragati.edu", progress: 70 },
      { name: "Ananya Iyer", role: "UI Designer", email: "ananya@pragati.edu", progress: 65 },
    ],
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
    description:
      "High-security mobile banking dashboard with real-time fund transfer, biometric authentication, and transaction statement generator.",
    avatars: [
      "https://i.pravatar.cc/100?img=12",
      "https://i.pravatar.cc/100?img=25",
      "https://i.pravatar.cc/100?img=37",
    ],
    showIssuesButton: false,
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
      },
      {
        id: "iss-52",
        title: "HIPAA Data Encryption Audit Incomplete",
        severity: "High",
        assignedTo: "Sneha Reddy",
        description: "Medical history documents stored in S3 require server-side encryption at rest keys.",
        resolved: false,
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
    description:
      "Distributed microservices architecture including catalog service, shopping cart, payment gateway, and order fulfillment workers.",
    avatars: [
      "https://i.pravatar.cc/100?img=60",
      "https://i.pravatar.cc/100?img=62",
      "https://i.pravatar.cc/100?img=68",
    ],
    showIssuesButton: false,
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
  },
];

export default function ProjectsDashboard() {
  const navigate = useNavigate();
  const location = useLocation();

  // State
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [activeTab, setActiveTab] = useState("All");
  const [sortOption, setSortOption] = useState("Priority");

  // Modals state
  const [viewingProject, setViewingProject] = useState(null);
  const [issuesProject, setIssuesProject] = useState(null);
  const [editingProject, setEditingProject] = useState(null);

  // Automatically open project detail modal when arriving from search navigation
  useEffect(() => {
    if (location.state?.projectId) {
      const match = projects.find(
        (p) => String(p.id) === String(location.state.projectId)
      );
      if (match) {
        setViewingProject(match);
      } else if (location.state.projectTitle) {
        const titleMatch = projects.find(
          (p) => p.title.toLowerCase() === location.state.projectTitle.toLowerCase()
        );
        if (titleMatch) {
          setViewingProject(titleMatch);
        }
      }
    }
  }, [location.state?.projectId, location.state?.projectTitle, projects]);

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
        p.updatedAt.includes("ago")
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
      result = result.filter((p) => p.updatedAt.includes("ago"));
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

  const handleToggleStatus = (project) => {
    const nextStatus =
      project.status === "active"
        ? "completed"
        : project.status === "completed"
        ? "risk"
        : "active";

    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id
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

  const handleDeleteProject = (project) => {
    setProjects((prev) => prev.filter((p) => p.id !== project.id));
    toast.success(`Project "${project.title}" archived successfully`);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingProject) return;

    setProjects((prev) =>
      prev.map((p) => (p.id === editingProject.id ? editingProject : p))
    );
    toast.success(`Project "${editingProject.title}" updated successfully!`);
    setEditingProject(null);
  };

  const handleResolveIssue = (issueId) => {
    if (!issuesProject) return;

    const updatedIssues = (issuesProject.issues || []).map((iss) =>
      iss.id === issueId ? { ...iss, resolved: true } : iss
    );

    const updatedProject = {
      ...issuesProject,
      issues: updatedIssues,
    };

    setIssuesProject(updatedProject);
    setProjects((prev) =>
      prev.map((p) => (p.id === issuesProject.id ? updatedProject : p))
    );

    toast.success("Issue marked as resolved!");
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
          {filteredProjects.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center shadow-sm">
              <div className="w-16 h-16 bg-blue-50 text-[#004ac6] rounded-full flex items-center justify-center mx-auto mb-4">
                <Code className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-gray-800">
                No {activeTab !== "All" ? activeTab : ""} Projects Found
              </h3>
              <p className="text-gray-500 max-w-md mx-auto mt-2 text-sm">
                There are no projects matching this filter criteria. Try selecting another tab or create a new project.
              </p>
              <button
                onClick={() => setActiveTab("All")}
                className="mt-5 px-4 py-2 bg-[#004ac6] text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition"
              >
                Reset Filter
              </button>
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
          <MentorResourcesSection />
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
    </div>
  );
}
import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation, useSearchParams, useNavigate } from "react-router-dom";
import KPIGrid from "../components/analytics/KPIGrid";
import SubmissionVelocityChart from "../components/analytics/SubmissionVelocityChart";
import AIInsightCards from "../components/analytics/AIInsightCards";
import TeamComparisonTable from "../components/analytics/TeamComparisonTable";
import PerformanceRadar from "../components/analytics/PerformanceRadar";
import AnalyticsFilters from "../components/analytics/AnalyticsFilters";
import useAnalytics from "../hooks/useAnalytics";
import { getAnalyticsEntities } from "../services/analyticsService";
import {
  Briefcase,
  User,
  Activity,
  Layers,
  ArrowLeft,
  X,
  Loader2,
  AlertCircle
} from "lucide-react";

export default function AnalyticsDashboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Entities cache for filter options
  const [entities, setEntities] = useState({
    projects: [],
    mentees: [],
    assessments: [],
    batches: ["All Batches"],
  });
  const [entitiesError, setEntitiesError] = useState("");

  // Load real entity lists on mount
  useEffect(() => {
    let isCurrent = true;
    async function loadEntities() {
      try {
        const data = await getAnalyticsEntities();
        if (isCurrent && data) {
          setEntities(data);
        }
      } catch (err) {
        if (isCurrent) {
          setEntitiesError(err.message || "Failed to load analytics filters.");
        }
      }
    }
    loadEntities();
    return () => {
      isCurrent = false;
    };
  }, []);

  // Compute canonical initial filters from query parameters and navigation state
  const initialFilters = useMemo(() => {
    const qProject = searchParams.get("projectId");
    const qMentee = searchParams.get("menteeId") || searchParams.get("studentId");
    const qAssessment = searchParams.get("assessmentId") || searchParams.get("activityId");
    const qPeriod = searchParams.get("period") || "All Time";
    const qBatch = searchParams.get("batch") || "All Batches";
    const qContext = searchParams.get("context") || searchParams.get("contextType");

    // Location state fallback
    const sProject = location.state?.projectId;
    const sProjectTitle = location.state?.projectTitle;
    const sMentee = location.state?.menteeId || location.state?.studentId;
    const sMenteeName = location.state?.studentName || location.state?.menteeName;
    const sAssessment = location.state?.assessmentId || location.state?.activityId;
    const sAssessmentTitle = location.state?.activityTitle || location.state?.assessmentTitle;
    const sContext = location.state?.contextType;

    const projectId = qProject || sProject || null;
    const menteeId = qMentee || sMentee || null;
    const assessmentId = qAssessment || sAssessment || null;

    let contextType = qContext || sContext;
    if (!contextType) {
      if (projectId) contextType = "project";
      else if (menteeId) contextType = "mentee";
      else if (assessmentId) contextType = "assessment";
      else contextType = "global";
    }

    return {
      contextType,
      projectId,
      projectTitle: sProjectTitle || null,
      menteeId,
      menteeName: sMenteeName || null,
      assessmentId,
      assessmentTitle: sAssessmentTitle || null,
      batch: qBatch,
      period: qPeriod,
    };
  }, [searchParams, location.state]);

  const [filters, setFilters] = useState(initialFilters);

  // Sync state whenever searchParams or location.state change
  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

  // Hook to fetch context-aware analytics
  const { analytics, loading, error } = useAnalytics(filters);

  // Reconcile entity display titles with loaded entities
  const resolvedEntityInfo = useMemo(() => {
    const ctx = filters.contextType;
    if (ctx === "project" && filters.projectId) {
      const match = entities.projects?.find((p) => String(p.id) === String(filters.projectId));
      return {
        type: "project",
        title: filters.projectTitle || match?.title || analytics?.context?.title || `Project #${filters.projectId}`,
        id: filters.projectId,
      };
    }
    if (ctx === "mentee" && filters.menteeId) {
      const match = entities.mentees?.find((m) => String(m.id) === String(filters.menteeId));
      return {
        type: "mentee",
        title: filters.menteeName || match?.name || analytics?.context?.name || `Mentee #${filters.menteeId}`,
        id: filters.menteeId,
      };
    }
    if (ctx === "assessment" && filters.assessmentId) {
      const match = entities.assessments?.find((a) => String(a.id) === String(filters.assessmentId));
      return {
        type: "assessment",
        title: filters.assessmentTitle || match?.title || analytics?.context?.title || `Assessment #${filters.assessmentId}`,
        id: filters.assessmentId,
      };
    }
    return {
      type: "global",
      title: "All Projects & Cohorts",
      id: null,
    };
  }, [filters, entities, analytics]);

  // Update filters and reflect in URL searchParams for persistability across refreshes
  const handleFilterChange = useCallback((key, value, extraProps = {}) => {
    setFilters((prev) => {
      const updated = {
        ...prev,
        [key]: value,
        ...extraProps,
      };

      // Synchronize searchParams
      const newParams = new URLSearchParams();
      if (updated.contextType && updated.contextType !== "global") {
        newParams.set("context", updated.contextType);
      }
      if (updated.projectId && updated.contextType === "project") {
        newParams.set("projectId", updated.projectId);
      }
      if (updated.menteeId && updated.contextType === "mentee") {
        newParams.set("menteeId", updated.menteeId);
      }
      if (updated.assessmentId && updated.contextType === "assessment") {
        newParams.set("assessmentId", updated.assessmentId);
      }
      if (updated.batch && updated.batch !== "All Batches") {
        newParams.set("batch", updated.batch);
      }
      if (updated.period && updated.period !== "All Time") {
        newParams.set("period", updated.period);
      }

      setSearchParams(newParams, { replace: true });
      return updated;
    });
  }, [setSearchParams]);

  // Reset to global analytics
  const handleResetToGlobal = useCallback(() => {
    setFilters({
      contextType: "global",
      projectId: null,
      projectTitle: null,
      menteeId: null,
      menteeName: null,
      assessmentId: null,
      assessmentTitle: null,
      batch: "All Batches",
      period: "All Time",
    });
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  // Dynamic titles based on context
  const pageHeader = useMemo(() => {
    if (resolvedEntityInfo.type === "project") {
      return {
        title: `Project Analytics: ${resolvedEntityInfo.title}`,
        subtitle: `Performance metrics, milestone progress, and team evaluations for ${resolvedEntityInfo.title}.`,
        badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
        icon: <Briefcase className="h-4 w-4 text-emerald-600" />,
        scopeLabel: "Project Scope",
      };
    }
    if (resolvedEntityInfo.type === "mentee") {
      return {
        title: `Mentee Analytics: ${resolvedEntityInfo.title}`,
        subtitle: `Individual student progress trajectory, completed modules, and competency breakdown.`,
        badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
        icon: <User className="h-4 w-4 text-blue-600" />,
        scopeLabel: "Mentee Scope",
      };
    }
    if (resolvedEntityInfo.type === "assessment") {
      return {
        title: `Assessment Analytics: ${resolvedEntityInfo.title}`,
        subtitle: `Submission velocity, pass rates, score distribution, and rubric evaluation.`,
        badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
        icon: <Activity className="h-4 w-4 text-amber-600" />,
        scopeLabel: "Assessment Scope",
      };
    }
    return {
      title: "Analytics Dashboard",
      subtitle: "Understand student performance, submission velocity, and assessment quality across all cohorts.",
      badgeColor: "bg-slate-100 text-slate-700 border-slate-200",
      icon: <Layers className="h-4 w-4 text-slate-500" />,
      scopeLabel: "Global Scope",
    };
  }, [resolvedEntityInfo]);

  // Dynamic table title
  const tableTitle = useMemo(() => {
    if (resolvedEntityInfo.type === "project") return `Team & Contributor Breakdown (${resolvedEntityInfo.title})`;
    if (resolvedEntityInfo.type === "mentee") return `Curriculum Modules Breakdown (${resolvedEntityInfo.title})`;
    if (resolvedEntityInfo.type === "assessment") return `Cohort Submission Results (${resolvedEntityInfo.title})`;
    return "Cohort & Project Comparison";
  }, [resolvedEntityInfo]);

  return (
    <div className="bg-slate-50 min-h-screen">
      {/* Context Banner if filtered */}
      {resolvedEntityInfo.type !== "global" && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 p-4 bg-white border border-blue-200 rounded-2xl shadow-xs animate-fade-in">
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${pageHeader.badgeColor}`}>
              {pageHeader.icon}
              {pageHeader.scopeLabel}
            </span>
            <div className="text-sm font-semibold text-slate-800">
              Filtered to: <strong className="text-blue-700 font-bold">{resolvedEntityInfo.title}</strong>
              {resolvedEntityInfo.id && (
                <span className="text-xs text-slate-400 font-normal ml-2">
                  (ID: {resolvedEntityInfo.id})
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetToGlobal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Global Analytics
            </button>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          {pageHeader.title}
        </h1>

        <p className="mt-1.5 text-sm text-slate-500">
          {pageHeader.subtitle}
        </p>

        {/* Dynamic Filters Bar */}
        <AnalyticsFilters
          filters={filters}
          onFilterChange={handleFilterChange}
          entities={entities}
          onResetGlobal={handleResetToGlobal}
        />
      </div>

      {/* Loading state */}
      {loading && (
        <div className="flex flex-col justify-center items-center h-80 bg-white rounded-2xl border border-slate-200 text-slate-500 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#004ac6]" />
          <p className="text-sm font-semibold text-slate-600">
            Calculating analytics for {resolvedEntityInfo.title}...
          </p>
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="flex flex-col justify-center items-center h-80 bg-rose-50 rounded-2xl border border-rose-200 text-rose-600 gap-3 p-6 text-center">
          <AlertCircle className="h-10 w-10 text-rose-500" />
          <h3 className="font-bold text-base text-rose-800">Unable to load analytics</h3>
          <p className="text-xs text-rose-600 max-w-md">{error}</p>
          <button
            type="button"
            onClick={() => handleFilterChange("period", filters.period)}
            className="mt-2 px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-bold hover:bg-rose-700 transition"
          >
            Retry Request
          </button>
        </div>
      )}

      {!entitiesError ? null : (
        <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Unable to load analytics filters: {entitiesError}
        </div>
      )}

      {/* Main Analytics Content */}
      {!loading && !error && analytics && (
        <div className="space-y-6">
          {(analytics.totalSubmissions ?? 0) === 0 && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900"
            >
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">No analytics data recorded for this account and filter selection</p>
                <p className="mt-0.5 text-amber-800">
                  No student submissions, quiz attempts, or project evaluations are linked to your mentor profile for{" "}
                  <strong>{resolvedEntityInfo.title}</strong> ({filters.batch || "All Batches"} · {filters.period || "All Time"}).
                </p>
              </div>
            </div>
          )}

          {/* KPI Summary Grid */}
          <section>
            <KPIGrid data={analytics.kpis} />
          </section>

          {/* Middle Section: Submission Velocity Chart & AI Insights */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-8 min-h-[380px]">
              <SubmissionVelocityChart
                data={analytics.velocity}
                labels={analytics.velocityLabels}
                period={filters.period}
                onPeriodChange={handleFilterChange}
              />
            </div>

            <div className="xl:col-span-4 min-h-[380px]">
              <AIInsightCards
                data={analytics.insights}
                totalSubmissions={analytics.totalSubmissions ?? 0}
              />
            </div>
          </section>

          {/* Bottom Section: Entity Breakdown Table & Radar */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-8 min-h-[360px]">
              <TeamComparisonTable
                data={analytics.teams}
                title={tableTitle}
              />
            </div>

            <div className="xl:col-span-4 min-h-[360px]">
              <PerformanceRadar data={analytics.radar} />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
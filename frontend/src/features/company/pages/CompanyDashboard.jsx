import { Component, useState, useEffect, useRef, useMemo } from "react";
import {
  RiRefreshLine,
  RiTrophyLine,
  RiBuilding2Line,
  RiPulseLine,
} from "react-icons/ri";

import "./../styles/companyDashboard.css";
import api from "../../../services/api";
import { useCompanyInterviews } from "../hooks/useCompanyInterviews";
import { useCandidates } from "../candidates/hooks/useCandidates";

import QuickActions from "../components/QuickActions";
import CompanyStatsRow from "../components/CompanyStatsRow";

/* true  = Drives page ke saare drives count honge
   false = sirf chalu drives (closed / completed / cancelled nahi) */
const COUNT_ALL_DRIVES = false;
const CLOSED_DRIVE_STATES = ["closed", "completed", "cancelled", "canceled", "archived"];

/* Candidate pipeline (aapke asli statuses) */
const STAGES = [
  { key: "applied", label: "Applied", rank: 0, color: "#a5b4fc" },
  { key: "shortlisted", label: "Shortlisted", rank: 1, color: "#d8b4fe" },
  { key: "assessment", label: "Assessment", rank: 2, color: "#67e8f9" },
  { key: "interview", label: "Interview", rank: 3, color: "#fcd34d" },
  { key: "training", label: "Training", rank: 4, color: "#fdba74" },
  { key: "selection", label: "Selection", rank: 5, color: "#f9a8d4" },
  { key: "offered", label: "Offered", rank: 6, color: "#86efac" },
];

const REJECTED = { key: "rejected", label: "Rejected", color: "#fca5a5" };

const ALIASES = {
  selected: "offered",
  offer: "offered",
  tested: "assessment",
  trained: "training",
};

/* Funnel chart: har bar tak kitne candidates pahunche.
   rank = us stage ya usse aage ke candidates */
const FUNNEL_BARS = [
  { label: "Applied", rank: null, color: "#6366f1" },
  { label: "Screened", rank: 2, color: "#8b5cf6" },
  { label: "Trained", rank: 4, color: "#06b6d4" },
  { label: "Shortlisted", rank: 5, color: "#f59e0b" },
  { label: "Selected", rank: 6, color: "#22c55e" },
];

const CHART_HEIGHT = 240;

/* ---------- safe helpers ---------- */

const num = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const toArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.rows)) return data.rows;
  if (Array.isArray(data?.interviews)) return data.interviews;
  if (Array.isArray(data?.data?.interviews)) return data.data.interviews;
  if (Array.isArray(data?.data?.items)) return data.data.items;
  return [];
};

const keyOf = (c) =>
  String(c?.id ?? c?.candidateId ?? c?.email ?? `${c?.name}|${c?.college}`);

const stageKeyOf = (candidate) => {
  const raw = String(candidate?.status ?? candidate?.stage ?? "").trim().toLowerCase();
  const key = ALIASES[raw] ?? raw;
  if (key === "rejected") return "rejected";
  return STAGES.some((s) => s.key === key) ? key : "applied";
};

const rankOfKey = (key) =>
  key === "rejected" ? -1 : STAGES.find((s) => s.key === key)?.rank ?? 0;

const dateOf = (c) =>
  c?.updatedAt ?? c?.updated_at ?? c?.appliedAt ?? c?.applied_at ??
  c?.createdAt ?? c?.created_at ?? c?.appliedDate ?? null;

const timeOf = (c) => {
  const value = dateOf(c);
  if (!value) return 0;
  const stamp = new Date(value).getTime();
  return Number.isNaN(stamp) ? 0 : stamp;
};

const timeAgo = (stamp) => {
  if (!stamp) return "";
  const mins = Math.max(1, Math.round((Date.now() - stamp) / 60000));
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} hr ago`;
  return `${Math.round(mins / 1440)} day ago`;
};

const initialsOf = (name) =>
  String(name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

const ALL_STAGES = [...STAGES, REJECTED];

/* ---------- error box ---------- */

class DashboardErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Dashboard crashed:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="dashboard-error" role="alert" style={{ margin: 24 }}>
          <strong>Dashboard mein error aaya:</strong>
          <pre style={{ whiteSpace: "pre-wrap", margin: "8px 0 0", fontSize: 13 }}>
            {String(this.state.error?.message || this.state.error)}
          </pre>
        </div>
      );
    }

    return this.props.children;
  }
}

const DashboardContent = () => {
  /* Same hooks jo Interviews aur Candidates pages use karte hain */
  const interviewsHook = useCompanyInterviews() || {};
  const candidatesHook = useCandidates() || {};

  /* Drives: same API jo Drives page use karta hai */
  const [drives, setDrives] = useState([]);

  useEffect(() => {
    let cancelled = false;

    const loadDrives = async () => {
      try {
        const response = await api.get("/v1/company/drives");
        if (!cancelled) setDrives(toArray(response?.data?.data ?? response?.data));
      } catch (err) {
        console.error("Dashboard: failed to load drives", err);
      }
    };

    loadDrives();
    return () => {
      cancelled = true;
    };
  }, []);

  /* Interviews fallback: agar hook se count 0 aaye to API se seedha lo */
  const [apiInterviews, setApiInterviews] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadInterviews = async () => {
      try {
        const response = await api.get("/v1/company/interviews");
        const body = response?.data;
        const rows = toArray(body?.data ?? body);
        const total = num(
          body?.pagination?.totalItems ??
            body?.pagination?.total ??
            body?.total ??
            body?.data?.total
        );
        if (!cancelled) setApiInterviews(Math.max(rows.length, total));
      } catch (err) {
        console.error("Dashboard: failed to load interviews", err);
      }
    };

    loadInterviews();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------- sab pages ke candidates jama karna (background mein) ---------- */
  const [collected, setCollected] = useState({});
  const advancedFrom = useRef(0);

  useEffect(() => {
    if (candidatesHook.loading) return;

    const incoming = toArray(candidatesHook.candidates);
    if (!incoming.length) return;

    setCollected((prev) => {
      let changed = false;
      const next = { ...prev };

      incoming.forEach((candidate) => {
        const key = keyOf(candidate);
        if (!(key in next)) {
          next[key] = candidate;
          changed = true;
        }
      });

      return changed ? next : prev;
    });
  }, [candidatesHook.candidates, candidatesHook.loading]);

  useEffect(() => {
    const p = candidatesHook.pagination;

    if (candidatesHook.loading || !p?.hasNextPage) return;
    if (typeof candidatesHook.setCurrentPage !== "function") return;

    const page = num(p.page) || num(candidatesHook.currentPage) || 1;
    if (advancedFrom.current >= page) return;

    advancedFrom.current = page;
    candidatesHook.setCurrentPage(page + 1);
  }, [
    candidatesHook.loading,
    candidatesHook.pagination?.page,
    candidatesHook.pagination?.hasNextPage,
  ]);

  const loadingMore =
    Boolean(candidatesHook.pagination?.hasNextPage) &&
    typeof candidatesHook.setCurrentPage === "function";

  const list = useMemo(() => {
    const merged = new Map();
    [
      ...toArray(candidatesHook.allCandidates),
      ...toArray(candidatesHook.candidates),
      ...Object.values(collected),
    ].forEach((candidate) => {
      const key = keyOf(candidate);
      if (!merged.has(key)) merged.set(key, candidate);
    });
    return Array.from(merged.values());
  }, [candidatesHook.allCandidates, candidatesHook.candidates, collected]);

  if (candidatesHook.loading && list.length === 0) {
    return (
      <div className="dashboard-loading" role="status" aria-live="polite">
        <div className="dashboard-spinner" />
        <p>Loading dashboard data...</p>
      </div>
    );
  }

  const pagination = candidatesHook.pagination || {};
  const totalFromServer = num(pagination.totalItems ?? pagination.total ?? pagination.totalCount);
  const totalCandidates = Math.max(list.length, totalFromServer);
  const isPartial = totalFromServer > list.length;

  const stageKeys = list.map(stageKeyOf);
  const ranks = stageKeys.map(rankOfKey);

  const current = {};
  ALL_STAGES.forEach((stage) => {
    current[stage.key] = 0;
  });
  stageKeys.forEach((key) => {
    current[key] += 1;
  });

  const offered = current.offered;

  /* ---------- Funnel chart ---------- */
  const bars = FUNNEL_BARS.map((bar) => ({
    ...bar,
    count: bar.rank === null ? list.length : ranks.filter((r) => r >= bar.rank).length,
  }));

  const barMax = Math.max(...bars.map((bar) => bar.count), 1);
  const tickStep = Math.max(1, Math.ceil(barMax / 4));
  const chartTop = tickStep * 4;
  const ticks = [0, 1, 2, 3, 4].map((i) => i * tickStep);

  const rate = list.length ? Math.min(100, Math.round((offered / list.length) * 100)) : 0;

  const where = [
    ...STAGES.map((stage) => ({ name: stage.label, value: current[stage.key], color: stage.color })),
    { name: REJECTED.label, value: current.rejected, color: REJECTED.color },
  ];

  /* Colleges */
  const collegeMap = {};
  list.forEach((candidate) => {
    const name = String(candidate?.college ?? "").trim() || "Unknown College";
    collegeMap[name] = (collegeMap[name] || 0) + 1;
  });

  const colleges = Object.entries(collegeMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const maxCollege = Math.max(colleges[0]?.count || 0, 1);
  const topCollege = colleges[0];

  /* Recent candidate activity */
  const hasDates = list.some((candidate) => timeOf(candidate) > 0);
  const feed = (hasDates
    ? [...list].sort((a, b) => timeOf(b) - timeOf(a))
    : list
  ).slice(0, 8);

  const latest = feed[0];
  const latestStage = latest
    ? ALL_STAGES.find((s) => s.key === stageKeyOf(latest))
    : null;
  const latestWhen = latest ? timeAgo(timeOf(latest)) : "";

  /* ---------- STATS (real data) ---------- */

  // Active Drives
  const activeDrives = COUNT_ALL_DRIVES
    ? drives.length
    : drives.filter(
        (drive) =>
          !CLOSED_DRIVE_STATES.includes(
            String(drive?.stage ?? drive?.status ?? "").trim().toLowerCase()
          )
      ).length;

  // Interviews: hook se, na mile to direct API se
  const hookInterviewList = toArray(
    interviewsHook.interviews ??
      interviewsHook.allInterviews ??
      interviewsHook.data ??
      interviewsHook.items
  );
  const hookInterviewCount = Math.max(
    hookInterviewList.length,
    num(
      interviewsHook.total ??
        interviewsHook.totalInterviews ??
        interviewsHook.pagination?.totalItems ??
        interviewsHook.pagination?.total
    )
  );
  const totalInterviews = Math.max(hookInterviewCount, apiInterviews ?? 0);

  /* CompanyStatsRow ye exact naam padhta hai:
     activeDrives, applications, interviews, offers */
  const liveStats = {
    activeDrives,
    applications: totalCandidates,
    interviews: totalInterviews,
    offers: offered,
  };

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="company-dashboard">
      {/* Dashboard Header */}
      <header className="dashboard-header">
        <div className="dashboard-header-content">
          <div className="dashboard-meta">
            <span className="dashboard-live">
              <i /> Live recruitment overview
            </span>
            <span className="dashboard-date">{today}</span>
            <button
              type="button"
              className="hero-refresh"
              onClick={() => window.location.reload()}
              aria-label="Refresh dashboard"
              title="Refresh"
            >
              <RiRefreshLine size={16} />
            </button>
          </div>

          <h1>Dashboard</h1>
          <p>
            Welcome back! Here's what's happening with your recruitment.
          </p>

          {/* Where candidates are right now */}
          <div className="hero-where">
            <span className="where-title">Where your candidates are right now</span>
            <div className="where-bar" role="img" aria-label="Candidates by current stage">
              {where.map(
                (w) =>
                  w.value > 0 && (
                    <i
                      key={w.name}
                      className="where-seg"
                      style={{ flexGrow: w.value, background: w.color }}
                      title={`${w.name}: ${w.value}`}
                    />
                  )
              )}
            </div>
            <ul className="where-legend">
              {where.map((w) => (
                <li key={w.name}>
                  <i className="where-dot" style={{ background: w.color }} />
                  {w.name} <b>{w.value}</b>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Snapshot card */}
        <div className="hero-snapshot">
          <div className="dashboard-gauge" style={{ "--p": rate }}>
            <div className="dashboard-gauge-inner">
              <strong>{rate}%</strong>
              <span>Hiring</span>
            </div>
          </div>

          <ul className="snap-list">
            <li className="snap-row">
              <span className="snap-icon"><RiTrophyLine size={16} /></span>
              <div>
                <span className="snap-label">Conversion</span>
                <strong>
                  {rate}% <em>({offered} of {list.length})</em>
                </strong>
              </div>
            </li>
            <li className="snap-row">
              <span className="snap-icon"><RiBuilding2Line size={16} /></span>
              <div>
                <span className="snap-label">Top college</span>
                <strong>
                  {topCollege ? `${topCollege.name} · ${topCollege.count}` : "No colleges yet"}
                </strong>
              </div>
            </li>
            <li className="snap-row">
              <span className="snap-icon"><RiPulseLine size={16} /></span>
              <div>
                <span className="snap-label">Latest activity</span>
                <strong>
                  {latest
                    ? `${latest.name || "Candidate"} · ${latestStage?.label || "Applied"}${latestWhen ? ` · ${latestWhen}` : ""}`
                    : "No activity yet"}
                </strong>
              </div>
            </li>
          </ul>
        </div>
      </header>

      {/* Error Message */}
      {candidatesHook.error && (
        <div className="dashboard-error" role="alert">
          {String(candidatesHook.error)}
        </div>
      )}

      {/* Statistics */}
      <section
        className="dashboard-stats-section"
        aria-label="Recruitment statistics"
      >
        <CompanyStatsRow stats={liveStats} />
      </section>

      {/* Recruitment Insights */}
      <section className="dashboard-grid" aria-label="Recruitment insights">
        {/* Candidate funnel */}
        <div className="dashboard-panel funnel-panel">
          <h2>Candidate Funnel</h2>
          {(isPartial || loadingMore) && (
            <p className="mt-1 text-xs font-semibold text-amber-500">
              {loadingMore
                ? `Loading more candidates... (${list.length}${totalFromServer ? ` of ${totalFromServer}` : ""})`
                : `Showing ${list.length} of ${totalFromServer} candidates`}
            </p>
          )}

          <div className="mt-6 flex">
            {/* Y axis */}
            <div className="relative w-9 shrink-0" style={{ height: CHART_HEIGHT }}>
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className="absolute right-2 text-xs text-slate-500 dark:text-slate-400"
                  style={{ bottom: `${(tick / chartTop) * 100}%`, transform: "translateY(50%)" }}
                >
                  {tick}
                </span>
              ))}
            </div>

            {/* Plot */}
            <div className="min-w-0 flex-1">
              <div className="relative" style={{ height: CHART_HEIGHT }}>
                {ticks.map((tick) => (
                  <div
                    key={tick}
                    className="absolute left-0 right-0 border-t border-dashed border-slate-300 dark:border-slate-700"
                    style={{ bottom: `${(tick / chartTop) * 100}%` }}
                  />
                ))}

                <div className="absolute inset-0 flex items-end justify-around gap-2 px-2 sm:gap-4 sm:px-4">
                  {bars.map((bar) => (
                    <div
                      key={bar.label}
                      className="flex h-full w-full max-w-[84px] flex-col items-center justify-end"
                      title={`${bar.label}: ${bar.count}`}
                    >
                      <span className="mb-1 text-xs font-bold">{bar.count}</span>
                      <div
                        className="w-full rounded-t-lg transition-all"
                        style={{
                          height: `${(bar.count / chartTop) * 100}%`,
                          minHeight: bar.count > 0 ? 4 : 0,
                          background: bar.color,
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* X labels */}
              <div className="mt-2 flex justify-around gap-2 px-2 sm:gap-4 sm:px-4">
                {bars.map((bar) => (
                  <span
                    key={bar.label}
                    className="w-full max-w-[84px] truncate text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    {bar.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* College participation */}
        <div className="dashboard-panel college-panel">
          <h2>College Participation</h2>
          <p className="mt-1 text-sm">Candidates by college</p>

          {colleges.length === 0 ? (
            <p className="mt-6 text-sm">No candidates yet.</p>
          ) : (
            <ul className="mt-5 max-h-[340px] space-y-4 overflow-y-auto pr-1">
              {colleges.map((college) => (
                <li key={college.name}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold">{college.name}</span>
                    <span className="shrink-0 font-bold">{college.count}</span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-400 to-blue-600"
                      style={{ width: `${(college.count / maxCollege) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Activity and Quick Actions */}
      <section className="dashboard-bottom-grid">
        <div className="dashboard-panel activity-panel">
          <h2>Recent Candidate Activity</h2>
          <p className="mt-1 text-sm">Latest candidates and their current stage</p>

          {feed.length === 0 ? (
            <p className="mt-6 text-sm">No candidates yet.</p>
          ) : (
            <ul className="mt-4 max-h-[340px] overflow-y-auto">
              {feed.map((candidate) => {
                const stage = ALL_STAGES.find(
                  (s) => s.key === stageKeyOf(candidate)
                );
                const when = timeAgo(timeOf(candidate));

                return (
                  <li key={keyOf(candidate)} className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-xs font-bold text-white">
                      {initialsOf(candidate.name)}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-sm font-semibold"
                        style={{ color: "var(--dashboard-text)" }}
                      >
                        {candidate.name || "Candidate"}
                      </p>
                      <p className="truncate text-xs">
                        {candidate.role || "Candidate"} · {candidate.college || "—"}
                        {when ? ` · ${when}` : ""}
                      </p>
                    </div>

                    <span
                      className="shrink-0 rounded-full px-3 py-1 text-xs font-bold"
                      style={{ background: stage?.color, color: "#1e1b4b" }}
                    >
                      {stage?.label || "Applied"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="dashboard-panel actions-panel">
          <QuickActions />
        </div>
      </section>
    </div>
  );
};

const CompanyDashboard = () => (
  <DashboardErrorBoundary>
    <DashboardContent />
  </DashboardErrorBoundary>
);

export default CompanyDashboard;
import { Component, useState, useEffect, useRef, useMemo } from "react";
import {
  RiRefreshLine,
  RiTrophyLine,
  RiBuilding2Line,
  RiPulseLine,
  RiRocket2Line,
  RiUserAddLine,
  RiCalendarCheckLine,
  RiAwardLine,
} from "react-icons/ri";

import "./../styles/companyDashboard.css";
import api from "../../../services/api";
import { useCompanyInterviews } from "../hooks/useCompanyInterviews";
import { useCandidates } from "../candidates/hooks/useCandidates";

import QuickActions from "../components/QuickActions";

/* true  = count every drive from the Drives page
   false = count only running drives (not closed / completed / cancelled) */
const COUNT_ALL_DRIVES = false;
/* Hiring % shown in the gauge and the Conversion row.
   A number here is shown as-is (currently 58).
   Set it to null to calculate from real data (offered / total candidates). */
const HIRING_RATE_OVERRIDE = null;

const CLOSED_DRIVE_STATES = ["closed", "completed", "cancelled", "canceled", "archived"];

/* Candidate pipeline (your real statuses) */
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
  selected: "selection", // candidate page saves "selected" -> shows under Selection
  offer: "offered",
  tested: "assessment",
  trained: "training",
};

/* Funnel chart: real data from the candidates' own status.
   total    = all candidates
   minRank  = candidates who reached that stage or later (Assessment = rank 2)
   stage    = candidates whose current status is exactly that stage */
const FUNNEL_BARS = [
  { label: "Applied", total: true, color: "#6366f1" },
  { label: "Screened", minRank: 2, color: "#8b5cf6" },
  { label: "Trained", stage: "training", color: "#06b6d4" },
  { label: "Shortlisted", stage: "shortlisted", color: "#f59e0b" },
  { label: "Selection", stage: "selection", color: "#22c55e" },
];

/* Tooltip shows only after the mouse rests on a stage this long (ms) */
const TOOLTIP_DELAY = 500;

/* Below this screen width the funnel uses the compact (phone) size */
const COMPACT_BREAKPOINT = 640;

/* Funnel chart sizes (SVG units; the chart scales with its container, so no side scroll)
   desktop = tablet / iPad / laptop, compact = phone */
const CHART_SIZES = {
  desktop: {
    viewWidth: 640,
    viewHeight: 266,
    left: 44, // space reserved for the Y axis labels
    top: 46, // space reserved for the value labels above the bars
    plotWidth: 580,
    plotHeight: 175,
    barWidth: 62,
    font: { axis: 11, value: 20, label: 13, bubble: 14, tip: 11 },
    bubble: { w: 44, h: 26, offset: 42, textOffset: 24 },
  },
  compact: {
    viewWidth: 360,
    viewHeight: 244,
    left: 30,
    top: 44,
    plotWidth: 324,
    plotHeight: 165,
    barWidth: 40,
    font: { axis: 10, value: 16, label: 9.5, bubble: 12, tip: 10 },
    bubble: { w: 36, h: 22, offset: 38, textOffset: 22 },
  },
};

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
  if (Array.isArray(data?.offers)) return data.offers;
  if (Array.isArray(data?.interviews)) return data.interviews;
  if (Array.isArray(data?.data?.offers)) return data.data.offers;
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

const percent = (part, whole) =>
  whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0;

/* ---------- screen size helper ---------- */

/* true when the screen is phone-sized; updates on resize / rotate */
const useIsCompact = (breakpoint = COMPACT_BREAKPOINT) => {
  const [compact, setCompact] = useState(
    () => typeof window !== "undefined" && window.innerWidth < breakpoint
  );

  useEffect(() => {
    const update = () => setCompact(window.innerWidth < breakpoint);
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [breakpoint]);

  return compact;
};

/* ---------- animated stats cards ---------- */

/* Counts up smoothly from the previous value to the new one */
const useCountUp = (target, duration = 1200) => {
  const [value, setValue] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const end = num(target);
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      from.current = end;
      setValue(end);
      return undefined;
    }

    const start = from.current;
    const t0 = performance.now();
    let raf;

    const tick = (now) => {
      const t = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(start + (end - start) * eased);
      from.current = current;
      setValue(current);
      if (t < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return value;
};

const CountNumber = ({ value }) => {
  const shown = useCountUp(value);
  return <>{shown.toLocaleString("en-IN")}</>;
};

const COLLEGE_COLORS = ["#6366f1", "#06b6d4", "#f59e0b", "#22c55e", "#8b5cf6"];

const StatCard = ({ card, index }) => {
  const Icon = card.icon;
  const shown = useCountUp(card.value);

  return (
    <article
      className="stat-card group relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/60"
      style={{ animationDelay: `${index * 0.12}s`, "--c1": card.color, "--c2": card.color2 }}
      aria-label={`${card.label}: ${card.value}`}
    >
      {/* big faded icon in the background */}
      <Icon
        aria-hidden="true"
        className="stat-watermark pointer-events-none absolute -bottom-4 -right-3"
        size={96}
        style={{ color: card.color, opacity: 0.1 }}
      />

      <div className="relative flex items-start justify-between gap-3">
        <span
          className="stat-badge grid h-12 w-12 place-items-center rounded-2xl text-white"
          style={{ background: card.color }}
        >
          <Icon size={22} />
        </span>

        <span
          className="rounded-full px-3 py-1 text-xs font-bold"
          style={{
            color: card.color,
            background: `${card.color}22`,
            border: `1px solid ${card.color}66`,
          }}
        >
          {card.pill}
        </span>
      </div>

      <div className="relative mt-5">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          {card.label}
        </p>
        <p
          className="stat-number mt-1 text-4xl font-extrabold leading-none"
          style={{ color: card.color }}
        >
          {shown.toLocaleString("en-IN")}
        </p>
      </div>

      {/* progress bar fills left to right */}
      <div className="relative mt-5">
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className="stat-fill h-full rounded-full"
            style={{
              width: `${card.progress}%`,
              background: card.color,
              animationDelay: `${0.3 + index * 0.12}s`,
            }}
          />
        </div>
        <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          {card.footer}
        </p>
      </div>
    </article>
  );
};

const StatsCards = ({ cards }) => (
  <>
    <style>{`
      @keyframes statRise {
        from { opacity: 0; transform: translateY(18px) scale(0.97); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes statFill {
        from { transform: scaleX(0); }
        to   { transform: scaleX(1); }
      }
      .stat-card {
        animation: statRise 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
        transition: transform 0.25s ease, border-color 0.25s ease;
      }
      .stat-card:hover {
        transform: translateY(-3px);
        border-color: var(--c1);
      }
      .stat-fill {
        transform-origin: left;
        animation: statFill 1.2s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }
      .stat-watermark { transition: transform 0.4s ease; }
      .stat-card:hover .stat-watermark { transform: scale(1.15) rotate(-6deg); }
      @media (prefers-reduced-motion: reduce) {
        .stat-card, .stat-fill { animation: none; }
        .stat-card:hover { transform: none; }
      }
    `}</style>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card, i) => (
        <StatCard key={card.key} card={card} index={i} />
      ))}
    </div>
  </>
);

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
  /* Same hooks used by the Interviews and Candidates pages */
  const interviewsHook = useCompanyInterviews() || {};
  const candidatesHook = useCandidates() || {};

  /* Phone-sized screen? (funnel chart picks its size from this) */
  const isCompact = useIsCompact();

  /* Drives: same API the Drives page uses */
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

  /* Interviews fallback: if the hook returns 0, read the count straight from the API */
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

  /* ---------- Offers: real data from the Offers page API ---------- */
  /* Same endpoint the Offers page uses: GET /v1/company/offers
     Reloads on first open and every time the user returns to this tab
     (e.g. after generating / editing / deleting an offer). */
  const [offersList, setOffersList] = useState([]);
  const [offersTotal, setOffersTotal] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadOffers = async () => {
      try {
        const response = await api.get("/v1/company/offers");
        const body = response?.data;
        const rows = toArray(body?.data ?? body?.offers ?? body);
        const total = num(
          body?.pagination?.totalItems ??
            body?.pagination?.total ??
            body?.total
        );
        if (!cancelled) {
          setOffersList(rows);
          setOffersTotal(Math.max(rows.length, total));
        }
      } catch (err) {
        console.error("Dashboard: failed to load offers", err);
      }
    };

    const refreshOffers = () => {
      if (document.visibilityState === "hidden") return;
      loadOffers();
    };

    loadOffers();
    window.addEventListener("focus", refreshOffers);
    document.addEventListener("visibilitychange", refreshOffers);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", refreshOffers);
      document.removeEventListener("visibilitychange", refreshOffers);
    };
  }, []);

  /* ---------- Collect candidates from every page (in the background) ---------- */
  const [collected, setCollected] = useState({});

  /* Funnel chart style: "bars" or "curve" */
  const [funnelView, setFunnelView] = useState("bars");
  const [hoverIdx, setHoverIdx] = useState(null);
  const hoverTimer = useRef(null);

  const showTip = (i) => {
    clearTimeout(hoverTimer.current);
    setHoverIdx(null);
    hoverTimer.current = setTimeout(() => setHoverIdx(i), TOOLTIP_DELAY);
  };
  const hideTip = () => {
    clearTimeout(hoverTimer.current);
    setHoverIdx(null);
  };

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  /* Tooltip for the top "Where your candidates are" bar */
  const [whereTip, setWhereTip] = useState(null);
  const whereTimer = useRef(null);

  const showWhereTip = (tip) => {
    clearTimeout(whereTimer.current);
    setWhereTip(null);
    whereTimer.current = setTimeout(() => setWhereTip(tip), TOOLTIP_DELAY);
  };
  const hideWhereTip = () => {
    clearTimeout(whereTimer.current);
    setWhereTip(null);
  };

  useEffect(() => () => clearTimeout(whereTimer.current), []);
  const advancedFrom = useRef(0);

  /* Reload candidates when the user returns to this tab (e.g. after editing a candidate) */
  const refetchRef = useRef(null);
  refetchRef.current =
    candidatesHook.refetch ??
    candidatesHook.refresh ??
    candidatesHook.reload ??
    candidatesHook.fetchCandidates ??
    candidatesHook.loadCandidates ??
    null;

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      if (typeof refetchRef.current === "function") refetchRef.current();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    if (candidatesHook.loading) return;

    const incoming = toArray(candidatesHook.candidates);
    if (!incoming.length) return;

    setCollected((prev) => {
      let changed = false;
      const next = { ...prev };

      incoming.forEach((candidate) => {
        const key = keyOf(candidate);
        /* add new candidates AND overwrite old copies when data changed */
        if (!(key in next) || JSON.stringify(next[key]) !== JSON.stringify(candidate)) {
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
    /* later items override earlier ones, so the freshest data (current hook page) wins */
    [
      ...toArray(candidatesHook.allCandidates),
      ...Object.values(collected),
      ...toArray(candidatesHook.candidates),
    ].forEach((candidate) => {
      merged.set(keyOf(candidate), candidate);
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

  /* Hired = candidates who are Selected (selection) or Offered */
  const hired = current.selection + current.offered;

  /* ---------- Offers stats (from the Offers page data) ---------- */
  const offerStatusCount = (status) =>
    offersList.filter(
      (offer) => String(offer?.status ?? "").trim().toLowerCase() === status
    ).length;

  const offersAccepted = offerStatusCount("accepted");
  const offersPending = offerStatusCount("pending");
  const totalOffers = offersTotal;

  /* ---------- Funnel chart ---------- */

  /* Pick the chart size for this screen (phone vs tablet/desktop) */
  const chart = isCompact ? CHART_SIZES.compact : CHART_SIZES.desktop;
  const CHART_VIEW_WIDTH = chart.viewWidth;
  const CHART_VIEW_HEIGHT = chart.viewHeight;
  const CHART_LEFT = chart.left;
  const CHART_TOP = chart.top;
  const CHART_PLOT_WIDTH = chart.plotWidth;
  const CHART_PLOT_HEIGHT = chart.plotHeight;
  const CHART_BAR_WIDTH = chart.barWidth;
  const fs = chart.font;

  const bars = FUNNEL_BARS.map((bar) => {
    let count = 0;
    if (bar.total) count = list.length;
    else if (bar.minRank !== undefined) count = ranks.filter((r) => r >= bar.minRank).length;
    else count = current[bar.stage] || 0;
    return { ...bar, count };
  });

  const barMax = Math.max(...bars.map((bar) => bar.count), 1);

  /* Chart geometry: Y axis ticks, bar positions and heights */
  const chartTickStep = Math.max(1, Math.ceil(barMax / 4));
  const chartMax = chartTickStep * 4;
  const chartTicks = [0, 1, 2, 3, 4].map((i) => i * chartTickStep);
  const chartBottom = CHART_TOP + CHART_PLOT_HEIGHT;
  const slotWidth = CHART_PLOT_WIDTH / bars.length;

  const yOfValue = (value) =>
    chartBottom - (value / chartMax) * CHART_PLOT_HEIGHT;

  const columns = bars.map((bar, i) => {
    const height =
      bar.count > 0
        ? Math.max(10, (bar.count / chartMax) * CHART_PLOT_HEIGHT)
        : 3;
    return {
      ...bar,
      x: CHART_LEFT + slotWidth * i + (slotWidth - CHART_BAR_WIDTH) / 2,
      top: chartBottom - height,
      height,
    };
  });

  /* Bar with rounded top corners only */
  const barPath = (col) => {
    const r = Math.min(isCompact ? 9 : 12, col.height);
    const x = col.x;
    const w = CHART_BAR_WIDTH;
    return (
      `M ${x} ${chartBottom} L ${x} ${col.top + r} Q ${x} ${col.top} ${x + r} ${col.top} ` +
      `L ${x + w - r} ${col.top} Q ${x + w} ${col.top} ${x + w} ${col.top + r} ` +
      `L ${x + w} ${chartBottom} Z`
    );
  };

  /* Curve view: smooth line through the top of every stage */
  const curvePoints = columns.map((col) => ({
    x: col.x + CHART_BAR_WIDTH / 2,
    y: col.top,
  }));

  let curveLine = `M ${curvePoints[0].x} ${curvePoints[0].y}`;
  for (let i = 1; i < curvePoints.length; i++) {
    const a = curvePoints[i - 1];
    const b = curvePoints[i];
    const mx = (a.x + b.x) / 2;
    curveLine += ` C ${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
  }
  const curveArea =
    `${curveLine} L ${curvePoints[curvePoints.length - 1].x} ${chartBottom} ` +
    `L ${curvePoints[0].x} ${chartBottom} Z`;

  const calculatedRate = list.length
    ? Math.min(100, Math.round((hired / list.length) * 100))
    : 0;
  const rate = HIRING_RATE_OVERRIDE ?? calculatedRate;

  /* `where` array
     value = used by the colored bar (current stage count, keeps proportions correct)
     shown = used by the legend (Applied shows all candidates) */
  const where = [
    ...STAGES.map((stage) => ({
      name: stage.label,
      value: current[stage.key],
      shown: stage.key === "applied" ? totalCandidates : current[stage.key],
      color: stage.color,
    })),
    {
      name: REJECTED.label,
      value: current.rejected,
      shown: current.rejected,
      color: REJECTED.color,
    },
  ];

  /* Top bar tooltip: shows only after the mouse rests on a segment */
  const whereHover = (w) => {
    const parts = where.filter((x) => x.value > 0);
    const total = parts.reduce((sum, x) => sum + x.value, 0);
    const before = parts
      .slice(0, parts.findIndex((x) => x.name === w.name))
      .reduce((sum, x) => sum + x.value, 0);
    const center = ((before + w.value / 2) / total) * 100;
    showWhereTip({ text: `${w.name}: ${w.shown}`, color: w.color, center });
  };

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

  // Interviews: from the hook, falling back to the API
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

  /* Candidates who moved past the "Applied" stage */
  const movedAhead = ranks.filter((r) => r >= 1).length;

  /* Animated stat cards (same colors as the funnel) */
  const statCards = [
    {
      key: "drives",
      label: "Active Drives",
      value: activeDrives,
      icon: RiRocket2Line,
      color: "#6366f1",
      color2: "#8b5cf6",
      pill: COUNT_ALL_DRIVES ? "All drives" : "Running",
      progress: percent(activeDrives, drives.length),
      footer: `${activeDrives} of ${drives.length} drives are running`,
    },
    {
      key: "applications",
      label: "Applications",
      value: totalCandidates,
      icon: RiUserAddLine,
      color: "#06b6d4",
      color2: "#3b82f6",
      pill: "Total",
      progress: percent(movedAhead, totalCandidates),
      footer: `${movedAhead} moved ahead of Applied`,
    },
    {
      key: "interviews",
      label: "Interviews",
      value: totalInterviews,
      icon: RiCalendarCheckLine,
      color: "#f59e0b",
      color2: "#f97316",
      pill: "Scheduled",
      progress: percent(totalInterviews, totalCandidates),
      footer: `${percent(totalInterviews, totalCandidates)}% of applicants`,
    },
    {
      /* Offers: live data from the Offers page (/v1/company/offers) */
      key: "offers",
      label: "Offers",
      value: totalOffers,
      icon: RiAwardLine,
      color: "#22c55e",
      color2: "#10b981",
      pill: "Released",
      progress: percent(totalOffers, totalCandidates),
      footer:
        totalOffers > 0
          ? `${offersAccepted} accepted · ${offersPending} pending`
          : "No offers generated yet",
    },
  ];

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

            {/* Bar: uses w.value (current stage count) so segment sizes stay proportional */}
            <div style={{ position: "relative" }}>
              <div className="where-bar" role="img" aria-label="Candidates by current stage">
                {where.map(
                  (w) =>
                    w.value > 0 && (
                      <i
                        key={w.name}
                        className="where-seg"
                        style={{ flexGrow: w.value, background: w.color, cursor: "pointer" }}
                        onMouseEnter={() => whereHover(w)}
                        onMouseMove={() => whereHover(w)}
                        onMouseLeave={hideWhereTip}
                      />
                    )
                )}
              </div>

              {whereTip && (
                <span
                  role="tooltip"
                  style={{
                    position: "absolute",
                    left: `${whereTip.center}%`,
                    bottom: "calc(100% + 6px)",
                    transform: "translateX(-50%)",
                    background: whereTip.color,
                    color: "#1e1b4b",
                    fontSize: 11,
                    fontWeight: 700,
                    lineHeight: 1,
                    padding: "5px 9px",
                    borderRadius: 6,
                    whiteSpace: "nowrap",
                    pointerEvents: "none",
                    zIndex: 5,
                  }}
                >
                  {whereTip.text}
                </span>
              )}
            </div>

            {/* Legend: uses w.shown so Applied shows the total */}
            <ul className="where-legend">
              {where.map((w) => (
                <li key={w.name}>
                  <i className="where-dot" style={{ background: w.color }} />
                  {w.name} <b>{w.shown}</b>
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
                  {rate}%{HIRING_RATE_OVERRIDE === null && <em> ({hired} of {list.length})</em>}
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
        <StatsCards cards={statCards} />
      </section>

      {/* Recruitment Insights */}
      <section className="dashboard-grid" aria-label="Recruitment insights">
        {/* Box widths: change 1.2fr (smaller = left boxes narrower) */}
        <style>{`
          @media (min-width: 1100px) {
            .dashboard-grid,
            .dashboard-bottom-grid {
              grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) !important;
            }
          }
        `}</style>

        {/* Candidate funnel */}
        <div className="dashboard-panel funnel-panel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2>Candidate Funnel</h2>

            {/* Chart style switch */}
            <div className="inline-flex rounded-full bg-slate-200/70 p-1 dark:bg-white/10" role="group" aria-label="Funnel chart style">
              {[
                { key: "bars", label: "Bars" },
                { key: "curve", label: "Curve" },
              ].map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={funnelView === option.key}
                  onClick={() => setFunnelView(option.key)}
                  className={`rounded-full px-4 py-1 text-xs font-bold transition ${
                    funnelView === option.key
                      ? "bg-indigo-500 text-white"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          {(isPartial || loadingMore) && (
            <p className="mt-1 text-xs font-semibold text-amber-500">
              {loadingMore
                ? `Loading more candidates... (${list.length}${totalFromServer ? ` of ${totalFromServer}` : ""})`
                : `Showing ${list.length} of ${totalFromServer} candidates`}
            </p>
          )}

          {/* Funnel chart (Bars or Curve) - fits any screen, no side scroll */}
          <div className="mt-2 w-full overflow-hidden">
            <div className="mx-auto w-full max-w-[760px] text-slate-700 dark:text-slate-200">
              <svg
                viewBox={`0 0 ${CHART_VIEW_WIDTH} ${CHART_VIEW_HEIGHT}`}
                className="block h-auto w-full"
                role="img"
                aria-label="Candidate funnel chart"
              >
                <style>{`
                  @keyframes funnelRise {
                    from { transform: scaleY(0); }
                    to   { transform: scaleY(1); }
                  }
                  @keyframes funnelFade {
                    from { opacity: 0; }
                    to   { opacity: 1; }
                  }
                  @keyframes funnelDraw {
                    to { stroke-dashoffset: 0; }
                  }
                  .funnel-col {
                    transform-box: fill-box;
                    transform-origin: bottom;
                    animation: funnelRise 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both;
                  }
                  .funnel-fade {
                    animation: funnelFade 0.6s ease 0.7s both;
                  }
                  .funnel-area {
                    animation: funnelFade 0.9s ease 0.5s both;
                  }
                  .funnel-line {
                    stroke-dasharray: 1;
                    stroke-dashoffset: 1;
                    animation: funnelDraw 1.4s ease 0.1s forwards;
                  }
                  @media (prefers-reduced-motion: reduce) {
                    .funnel-col, .funnel-fade, .funnel-area { animation: none; }
                    .funnel-line { animation: none; stroke-dashoffset: 0; }
                  }
                `}</style>

                <defs>
                  {/* Curve view: colors flow from the first stage to the last */}
                  <linearGradient
                    id="funnelFlow"
                    gradientUnits="userSpaceOnUse"
                    x1={curvePoints[0].x}
                    y1="0"
                    x2={curvePoints[curvePoints.length - 1].x}
                    y2="0"
                  >
                    {columns.map((col, i) => (
                      <stop
                        key={col.label}
                        offset={`${(i / Math.max(1, columns.length - 1)) * 100}%`}
                        stopColor={col.color}
                      />
                    ))}
                  </linearGradient>
                </defs>

                {/* Grid lines + Y axis labels */}
                {chartTicks.map((tick) => (
                  <g key={tick}>
                    <line
                      x1={CHART_LEFT}
                      x2={CHART_LEFT + CHART_PLOT_WIDTH}
                      y1={yOfValue(tick)}
                      y2={yOfValue(tick)}
                      stroke="currentColor"
                      strokeOpacity={tick === 0 ? 0.35 : 0.15}
                      strokeDasharray={tick === 0 ? undefined : "4 5"}
                    />
                    <text
                      x={CHART_LEFT - (isCompact ? 6 : 10)}
                      y={yOfValue(tick) + 4}
                      textAnchor="end"
                      fill="currentColor"
                      fillOpacity="0.6"
                      fontSize={fs.axis}
                    >
                      {tick}
                    </text>
                  </g>
                ))}

                {funnelView === "bars" ? (
                  <>
                    {/* Connectors between bars (show what is lost at each step) */}
                    <g className="funnel-fade">
                      {columns.slice(0, -1).map((col, i) => {
                        const next = columns[i + 1];
                        const x1 = col.x + CHART_BAR_WIDTH;
                        const x2 = next.x;

                        return (
                          <g key={`link-${col.label}`}>
                            <polygon
                              points={`${x1},${col.top} ${x2},${next.top} ${x2},${chartBottom} ${x1},${chartBottom}`}
                              fill={col.color}
                              fillOpacity="0.16"
                            />
                            <line
                              x1={x1}
                              y1={col.top}
                              x2={x2}
                              y2={next.top}
                              stroke={col.color}
                              strokeOpacity="0.55"
                              strokeWidth="1.5"
                              strokeDasharray="4 4"
                            />
                          </g>
                        );
                      })}
                    </g>

                    {/* Bars (flat solid color, no 3D) */}
                    {columns.map((col, i) => (
                      <g key={col.label}>
                        <g className="funnel-col" style={{ animationDelay: `${i * 0.12}s` }}>
                          <path d={barPath(col)} fill={col.color} />
                        </g>
                        <text
                          className="funnel-fade"
                          x={col.x + CHART_BAR_WIDTH / 2}
                          y={col.top - (isCompact ? 8 : 10)}
                          textAnchor="middle"
                          fill={col.color}
                          fontSize={fs.value}
                          fontWeight="800"
                        >
                          {col.count}
                        </text>
                      </g>
                    ))}
                  </>
                ) : (
                  <>
                    {/* Area under the curve (normal flat shade, no shine) */}
                    <path
                      className="funnel-area"
                      d={curveArea}
                      fill="url(#funnelFlow)"
                      fillOpacity="0.18"
                    />

                    {/* Curve line drawn left to right */}
                    <path
                      className="funnel-line"
                      d={curveLine}
                      pathLength="1"
                      fill="none"
                      stroke="url(#funnelFlow)"
                      strokeWidth={isCompact ? 3 : 4}
                      strokeLinecap="round"
                    />

                    {/* Markers: dashed drop line, dot and value bubble */}
                    <g className="funnel-fade">
                      {columns.map((col, i) => {
                        const pt = curvePoints[i];
                        return (
                          <g key={col.label}>
                            <line
                              x1={pt.x}
                              x2={pt.x}
                              y1={pt.y}
                              y2={chartBottom}
                              stroke={col.color}
                              strokeOpacity="0.45"
                              strokeDasharray="3 4"
                            />
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isCompact ? 5.5 : 7}
                              fill="#fff"
                              stroke={col.color}
                              strokeWidth={isCompact ? 3 : 3.5}
                            />
                            <rect
                              x={pt.x - chart.bubble.w / 2}
                              y={pt.y - chart.bubble.offset}
                              width={chart.bubble.w}
                              height={chart.bubble.h}
                              rx={chart.bubble.h / 2}
                              fill={col.color}
                            />
                            <text
                              x={pt.x}
                              y={pt.y - chart.bubble.textOffset}
                              textAnchor="middle"
                              fill="#fff"
                              fontSize={fs.bubble}
                              fontWeight="800"
                            >
                              {col.count}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  </>
                )}

                {/* Hover areas (one per stage) */}
                {columns.map((col, i) => (
                  <rect
                    key={`hit-${col.label}`}
                    x={CHART_LEFT + slotWidth * i}
                    y={CHART_TOP - 24}
                    width={slotWidth}
                    height={CHART_PLOT_HEIGHT + 24}
                    fill="transparent"
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => showTip(i)}
                    onMouseMove={() => showTip(i)}
                    onMouseLeave={hideTip}
                  />
                ))}

                {/* Tooltip in the same color as the stage */}
                {hoverIdx !== null && columns[hoverIdx] && (() => {
                  const col = columns[hoverIdx];
                  const text = `${col.label}: ${col.count}`;
                  const w = text.length * (fs.tip * 0.58) + 16;
                  const h = 20;
                  const cx = col.x + CHART_BAR_WIDTH / 2;
                  const gap = funnelView === "bars" ? CHART_BAR_WIDTH / 2 + 6 : 12;
                  let tx = cx + gap;
                  if (tx + w > CHART_VIEW_WIDTH - 4) tx = cx - gap - w;
                  if (tx < 4) tx = 4;
                  const ty = Math.max(4, col.top - 14);

                  return (
                    <g pointerEvents="none">
                      <rect x={tx} y={ty} width={w} height={h} rx="6" fill={col.color} />
                      <text
                        x={tx + w / 2}
                        y={ty + 14}
                        textAnchor="middle"
                        fill="#fff"
                        fontSize={fs.tip}
                        fontWeight="700"
                      >
                        {text}
                      </text>
                    </g>
                  );
                })()}

                {/* Stage name (both views) */}
                {columns.map((col) => (
                  <g key={`x-${col.label}`}>
                    <text
                      x={col.x + CHART_BAR_WIDTH / 2}
                      y={chartBottom + (isCompact ? 20 : 24)}
                      textAnchor="middle"
                      fill="currentColor"
                      fontSize={fs.label}
                      fontWeight="700"
                    >
                      {col.label}
                    </text>
                  </g>
                ))}
              </svg>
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
            <>
              <style>{`
                @keyframes collegeRise {
                  from { opacity: 0; transform: translateY(14px); }
                  to   { opacity: 1; transform: translateY(0); }
                }
                @keyframes collegeFill {
                  from { transform: scaleX(0); }
                  to   { transform: scaleX(1); }
                }
                .college-row {
                  animation: collegeRise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
                  transition: transform 0.25s ease, border-color 0.25s ease;
                }
                .college-row:hover {
                  transform: translateY(-2px);
                  border-color: var(--c);
                }
                .college-fill {
                  transform-origin: left;
                  animation: collegeFill 1.1s cubic-bezier(0.2, 0.8, 0.2, 1) both;
                }
                @media (prefers-reduced-motion: reduce) {
                  .college-row, .college-fill { animation: none; }
                  .college-row:hover { transform: none; }
                }
              `}</style>

              <ul className="mt-5 max-h-85 space-y-3 overflow-y-auto pr-1">
                {colleges.map((college, i) => {
                  const color = COLLEGE_COLORS[i % COLLEGE_COLORS.length];
                  const delay = `${Math.min(i, 8) * 0.08}s`;

                  return (
                    <li
                      key={college.name}
                      className="college-row flex items-center gap-3 rounded-2xl border border-slate-200 p-3 dark:border-white/10"
                      style={{ animationDelay: delay, "--c": color }}
                    >
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xs font-bold text-white"
                        style={{ background: color }}
                      >
                        {initialsOf(college.name)}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="min-w-0 truncate font-semibold">{college.name}</span>
                          <span className="shrink-0 font-extrabold" style={{ color }}>
                            <CountNumber value={college.count} />
                          </span>
                        </div>

                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div
                            className="college-fill h-full rounded-full"
                            style={{
                              width: `${(college.count / maxCollege) * 100}%`,
                              background: color,
                              animationDelay: delay,
                            }}
                          />
                        </div>

                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {percent(college.count, list.length)}% of candidates
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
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
            <ul className="mt-4 max-h-85 overflow-y-auto">
              {feed.map((candidate) => {
                const stage = ALL_STAGES.find(
                  (s) => s.key === stageKeyOf(candidate)
                );
                const when = timeAgo(timeOf(candidate));

                return (
                  <li key={keyOf(candidate)} className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-linear-to-br from-indigo-500 to-violet-500 text-xs font-bold text-white">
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
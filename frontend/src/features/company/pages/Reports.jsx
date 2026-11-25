import { useState, useRef, useEffect, useMemo } from "react";
import { BarChart3 } from "lucide-react";
import { useCompanyReports } from "../hooks/useCompanyReports";

// CONSTANTS
const TABLE_COLUMNS = [
  { key: "applied", label: "Applied" },
  { key: "screened", label: "Screened" },
  { key: "trained", label: "Trained" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "selected", label: "Selected" },
];

const PAGE_SIZE = 8;

const PERIOD_OPTIONS = ["Q1 2026", "Q2 2026", "Year to Date", "Custom"];

// HEADER (same design as Offer Management header)
function ReportsHeader({ totalApplied, totalHired, selectionRatio }) {
  const stats = [
    { label: "Total applied", value: totalApplied },
    { label: "Total hired", value: totalHired },
    { label: "Selection ratio", value: `${selectionRatio}%` },
  ];

  return (
    <div
      className="
        relative overflow-hidden rounded-3xl
        bg-gradient-to-r from-indigo-600 via-[#6d5df0] to-violet-600
        px-4 py-6 sm:px-8 sm:py-8
        shadow-lg shadow-indigo-600/20
        dark:border dark:border-indigo-900
        dark:from-[#1e1b4b] dark:via-[#2e2a7a] dark:to-[#3b1d6e]
        dark:shadow-black/30
      "
    >
      {/* Stat row layout: plain CSS so global styles can't stack the boxes */}
      <style>{`
        .rp-stats {
          display: grid !important;
          grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
          gap: 8px !important;
          width: 100% !important;
        }
        .rp-stat {
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          min-width: 0 !important;
          min-height: 82px !important;
          padding: 12px 4px !important;
          text-align: center !important;
          border-radius: 16px !important;
          border: 1px solid rgba(255,255,255,0.25) !important;
          background: rgba(255,255,255,0.15) !important;
        }
        @media (min-width: 640px) {
          .rp-stats {
            display: flex !important;
            width: auto !important;
            flex-shrink: 0 !important;
            gap: 12px !important;
          }
          .rp-stat {
            min-width: 110px !important;
            min-height: 0 !important;
            padding: 16px 20px !important;
          }
        }
      `}</style>

      {/* dotted pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 dark:opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.16) 1.5px, transparent 1.5px)",
          backgroundSize: "22px 22px",
        }}
      />

      <div className="relative flex flex-col gap-5 sm:gap-6 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: title */}
        <div className="min-w-0">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1.5">
            <BarChart3 size={14} className="text-white" />
            <span className="text-xs font-semibold text-white">
              Reports center
            </span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Reports & Analytics
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-white/85">
            Comprehensive insights into your recruitment performance
          </p>
        </div>

        {/* Right: stat boxes, side by side like Offer Management */}
        <div className="rp-stats">
          {stats.map((item) => (
            <div key={item.label} className="rp-stat">
              <strong className="block whitespace-nowrap text-[22px] font-extrabold leading-tight text-white sm:text-3xl">
                {item.value}
              </strong>
              <span className="mt-1 text-[10px] font-medium leading-tight text-white/80 sm:text-xs">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ICONS
function DownloadIcon() {
  return (
    <svg
      className="w-4 h-4 flex-shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3M7 10l5 5 5-5M12 15V3"
      />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      className="w-4 h-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <circle cx="11" cy="11" r="8" />
      <path strokeLinecap="round" d="m21 21-4.35-4.35" />
    </svg>
  );
}

// PERIOD DROPDOWN
function PeriodDropdown({ period, setPeriod }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  return (
    <div className="relative w-full sm:w-auto" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        className="w-full sm:w-auto flex items-center justify-between gap-3 min-w-0 sm:min-w-[140px] px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-700 font-medium hover:border-blue-300 transition-colors"
      >
        <span>{period}</span>

        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m19 9-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-full sm:w-48 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1.5">
          {PERIOD_OPTIONS.map((option) => (
            <button
              type="button"
              key={option}
              onClick={() => {
                setPeriod(option);
                setOpen(false);
              }}
              className={`w-full flex items-center justify-between px-4 py-2.5 text-sm text-left ${
                period === option
                  ? "text-blue-600 bg-blue-50 font-semibold"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              {option}
              {period === option && <span className="text-blue-600">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// KPI CARD
function KpiCard({ label, value, description, color }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 lg:p-6 shadow-sm hover:shadow-md transition-shadow min-w-0">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider leading-relaxed">
        {label}
      </p>

      <p className="text-2xl sm:text-3xl font-bold text-gray-900 mt-3 break-words">
        {value}
      </p>

      <p className={`text-xs sm:text-sm mt-2 font-medium ${color}`}>
        {description}
      </p>
    </div>
  );
}

// FUNNEL BAR
function FunnelBar({ stage, maxCount }) {
  const count = Number(stage.count) || 0;

  const width = maxCount > 0 ? Math.min((count / maxCount) * 100, 100) : 0;

  return (
    <div className="mb-6 last:mb-0">
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-sm font-semibold text-gray-700 truncate">
          {stage.label}
        </span>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs sm:text-sm text-gray-500 whitespace-nowrap">
            {count.toLocaleString()} ({stage.pct ?? 0}%)
          </span>

          {stage.drop !== null && stage.drop !== undefined && (
            <span className="text-xs font-semibold text-red-600 bg-red-50 border border-red-100 px-2 py-1 rounded-full whitespace-nowrap">
              ↓ {stage.drop}%
            </span>
          )}
        </div>
      </div>

      <div className="w-full h-3 sm:h-4 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{
            width: `${width}%`,
            backgroundColor: stage.color || "#3B82F6",
          }}
        />
      </div>
    </div>
  );
}

// KEY INSIGHT
function KeyInsight({ funnelStages }) {
  if (!funnelStages || funnelStages.length < 2) return null;

  const stagesWithDrop = funnelStages.filter(
    (stage) => stage.drop !== null && stage.drop !== undefined
  );

  if (stagesWithDrop.length === 0) return null;

  const worst = stagesWithDrop.reduce((previous, current) =>
    Number(current.drop) > Number(previous.drop) ? current : previous
  );

  const index = funnelStages.indexOf(worst);
  const previousStage = index > 0 ? funnelStages[index - 1] : null;

  return (
    <div className="mt-6 flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-xl p-3 sm:p-4">
      <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex-shrink-0">
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="10" />
          <path strokeLinecap="round" d="M12 16v-4m0-4h.01" />
        </svg>
      </span>

      <div className="min-w-0">
        <p className="text-sm font-semibold text-amber-900 mb-1">
          Key recruitment insight
        </p>

        <p className="text-xs sm:text-sm text-amber-800 leading-relaxed">
          The largest drop-off occurs between{" "}
          <strong>{previousStage?.label || "Applied"}</strong> and{" "}
          <strong>{worst.label}</strong> stages ({worst.drop}%). Review this
          stage to identify opportunities to improve candidate conversion.
        </p>
      </div>
    </div>
  );
}

// PIE CHART
function PieChart({ data }) {
  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  const cx = 110;
  const cy = 110;
  const radius = 82;
  let startAngle = -90;

  const toRadians = (degrees) => (degrees * Math.PI) / 180;

  const slices = data.map((item) => {
    const value = Number(item.value) || 0;
    const angle = total > 0 ? (value / total) * 360 : 0;

    const start = startAngle;
    const end = startAngle + angle;
    startAngle = end;

    const x1 = cx + radius * Math.cos(toRadians(start));
    const y1 = cy + radius * Math.sin(toRadians(start));

    const x2 = cx + radius * Math.cos(toRadians(end));
    const y2 = cy + radius * Math.sin(toRadians(end));

    const largeArc = angle > 180 ? 1 : 0;

    let path = "";

    if (angle >= 360) {
      path = `M ${cx} ${cy - radius}
        A ${radius} ${radius} 0 1 1 ${cx} ${cy + radius}
        A ${radius} ${radius} 0 1 1 ${cx} ${cy - radius} Z`;
    } else if (angle > 0) {
      path = `M ${cx} ${cy}
        L ${x1} ${y1}
        A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
    }

    return { ...item, path };
  });

  if (total === 0) {
    return (
      <div className="w-44 h-44 rounded-full border-[18px] border-gray-100 flex items-center justify-center">
        <span className="text-xs text-gray-400">No data</span>
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 220 220"
      className="w-full max-w-[220px] h-auto"
      role="img"
      aria-label="Hiring success rate distribution"
    >
      {slices.map((slice) => (
        <path
          key={slice.label}
          d={slice.path}
          fill={slice.color}
          stroke="white"
          strokeWidth="2"
        />
      ))}

      <circle cx={cx} cy={cy} r="48" fill="white" />

      <text
        x={cx}
        y={cy - 5}
        textAnchor="middle"
        fontSize="22"
        fontWeight="700"
        fill="#111827"
      >
        {Math.round(total)}%
      </text>

      <text x={cx} y={cy + 15} textAnchor="middle" fontSize="10" fill="#6B7280">
        Distribution
      </text>
    </svg>
  );
}

// LINE CHART
function LineChart({ data }) {
  if (
    !data ||
    !Array.isArray(data.months) ||
    data.months.length === 0 ||
    !Array.isArray(data.series) ||
    data.series.length === 0
  ) {
    return (
      <div className="w-full min-h-[200px] flex items-center justify-center text-sm text-gray-400">
        No monthly trend data available.
      </div>
    );
  }

  const W = 420;
  const H = 220;
  const padL = 38;
  const padR = 14;
  const padT = 18;
  const padB = 32;

  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const allValues = data.series.flatMap((series) =>
    series.values.map((value) => Number(value) || 0)
  );

  const maxValue = Math.max(...allValues, 100);

  const xPosition = (index) =>
    padL +
    (data.months.length > 1
      ? (index / (data.months.length - 1)) * chartW
      : chartW / 2);

  const yPosition = (value) =>
    padT + chartH - ((Number(value) || 0) / maxValue) * chartH;

  const yTicks = Array.from({ length: 5 }, (_, index) =>
    Math.round((maxValue / 4) * index)
  );

  return (
    <div className="w-full min-w-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto"
        role="img"
        aria-label="Monthly hiring trends chart"
      >
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yPosition(tick)}
              x2={W - padR}
              y2={yPosition(tick)}
              stroke="#E5E7EB"
              strokeDasharray="4 4"
            />

            <text
              x={padL - 7}
              y={yPosition(tick) + 3}
              textAnchor="end"
              fontSize="10"
              fill="#9CA3AF"
            >
              {tick}
            </text>
          </g>
        ))}

        {data.series.map((series) => {
          const points = data.months
            .map((_, index) => {
              const value = series.values[index] ?? 0;
              return `${xPosition(index)},${yPosition(value)}`;
            })
            .join(" ");

          return (
            <g key={series.label}>
              <polyline
                points={points}
                fill="none"
                stroke={series.color || "#3B82F6"}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {data.months.map((_, index) => {
                const value = series.values[index] ?? 0;

                return (
                  <circle
                    key={index}
                    cx={xPosition(index)}
                    cy={yPosition(value)}
                    r="3.5"
                    fill="white"
                    stroke={series.color || "#3B82F6"}
                    strokeWidth="2"
                  />
                );
              })}
            </g>
          );
        })}

        {data.months.map((month, index) => (
          <text
            key={`${month}-${index}`}
            x={xPosition(index)}
            y={H - 7}
            textAnchor="middle"
            fontSize="10"
            fill="#9CA3AF"
          >
            {month}
          </text>
        ))}
      </svg>
    </div>
  );
}

// MAIN REPORTS PAGE
export default function ReportsAnalyticsFull() {
  const {
    kpis,
    funnelData = [],
    trendsData,
    collegeData = [],
    loading,
    error,
    exportReport,
  } = useCompanyReports();

  const [period, setPeriod] = useState("Custom");
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState("selected");
  const [sortDir, setSortDir] = useState("desc");
  const [minRateFilter, setMinRateFilter] = useState(0);
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [page, setPage] = useState(1);

  const filterRef = useRef(null);

  // CLOSE FILTER WHEN CLICKING OUTSIDE
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setFilterDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  // FILTER AND SORT COLLEGE DATA
  const filtered = useMemo(() => {
    return [...collegeData]
      .filter((row) =>
        (row.college || "").toLowerCase().includes(search.toLowerCase().trim())
      )
      .filter((row) => (Number(row.rate) || 0) >= minRateFilter)
      .sort((a, b) => {
        const first = Number(a[sortCol]) || 0;
        const second = Number(b[sortCol]) || 0;

        return sortDir === "desc" ? second - first : first - second;
      });
  }, [collegeData, search, minRateFilter, sortCol, sortDir]);

  // RESET PAGE WHEN FILTERS CHANGE
  useEffect(() => {
    setPage(1);
  }, [search, minRateFilter, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  const currentPage = Math.min(page, totalPages);

  const paginatedData = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // SORT HANDLER
  const handleSort = (column) => {
    if (sortCol === column) {
      setSortDir((previous) => (previous === "desc" ? "asc" : "desc"));
    } else {
      setSortCol(column);
      setSortDir("desc");
    }
  };

  // LOADING STATE
  if (loading) {
    return (
      <div className="w-full min-h-[400px] flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-gray-500 font-medium mt-4">
            Loading analytics reports...
          </p>
        </div>
      </div>
    );
  }

  // FUNNEL CALCULATIONS
  const totalApplied =
    Number(funnelData.find((item) => item.label === "Applied")?.count) || 0;

  const totalSelected =
    Number(funnelData.find((item) => item.label === "Selected")?.count) || 0;

  const selectionPercentage =
    totalApplied > 0 ? Math.round((totalSelected / totalApplied) * 100) : 0;

  // PIE CHART DATA
  // Rejected is currently a fixed placeholder because the hook
  // does not provide a rejected percentage in the supplied code.
  const rejectedPct = 19;
  const hiredPct = Math.min(selectionPercentage, 100 - rejectedPct);
  const processPct = Math.max(0, 100 - hiredPct - rejectedPct);

  const pieData = [
    { label: "In Process", value: processPct, color: "#3B82F6" },
    { label: "Hired", value: hiredPct, color: "#10B981" },
    { label: "Rejected", value: rejectedPct, color: "#94A3B8" },
  ];

  const maxFunnelCount =
    funnelData.length > 0
      ? Math.max(...funnelData.map((item) => Number(item.count) || 0), 1)
      : 1;

  // KPI DATA
  const kpiItems = [
    {
      label: "Average Applicants / Drive",
      value: totalApplied.toLocaleString(),
      description: "Total applicant database",
      color: "text-gray-500",
    },
    {
      label: "Total Hired",
      value: totalSelected.toLocaleString(),
      description: "Successful drive selections",
      color: "text-green-600",
    },
    {
      label: "Selection Ratio",
      value: `${kpis?.selectionRatio ?? 0}%`,
      description: "Application to selection",
      color: "text-blue-600",
    },
    {
      label: "Time to Hire",
      value: `${kpis?.timeToHire ?? 0} Days`,
      description: "Average selection cycle",
      color: "text-amber-600",
    },
  ];

  return (
    <div
      className="reports-page w-full min-w-0 max-w-none m-0 p-0 overflow-x-clip bg-slate-50"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap"
        rel="stylesheet"
      />

      {/* MAIN CONTENT */}
      <main className="w-full min-w-0 px-4 sm:px-6 lg:px-9 py-5 sm:py-6 space-y-5 sm:space-y-6">
        {/* HERO HEADER */}
        <ReportsHeader
          totalApplied={totalApplied.toLocaleString()}
          totalHired={totalSelected.toLocaleString()}
          selectionRatio={kpis?.selectionRatio ?? 0}
        />

        {/* PERIOD + EXPORT */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:justify-end items-center gap-2 sm:gap-3 w-full">
          <PeriodDropdown period={period} setPeriod={setPeriod} />

          <button
            type="button"
            onClick={exportReport}
            className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors whitespace-nowrap"
          >
            <DownloadIcon />
            Export Report
          </button>
        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <div
            role="alert"
            className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm"
          >
            {error}
          </div>
        )}

        {/* KPI SECTION */}
        <section>
          <div className="mb-4">
            <h2 className="text-sm font-bold text-gray-800">
              Recruitment Overview
            </h2>

            <p className="text-xs text-gray-500 mt-1">
              Key performance indicators
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            {kpiItems.map((item) => (
              <KpiCard
                key={item.label}
                label={item.label}
                value={item.value}
                description={item.description}
                color={item.color}
              />
            ))}
          </div>
        </section>

        {/* CANDIDATE CONVERSION FUNNEL */}
        <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 lg:p-6 shadow-sm min-w-0">
          <div className="mb-6">
            <h2 className="text-base font-bold text-gray-900">
              Candidate Conversion Funnel
            </h2>

            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Track candidates through each recruitment stage
            </p>
          </div>

          {funnelData.length > 0 ? (
            <>
              {funnelData.map((stage) => (
                <FunnelBar
                  key={stage.label}
                  stage={stage}
                  maxCount={maxFunnelCount}
                />
              ))}

              <KeyInsight funnelStages={funnelData} />
            </>
          ) : (
            <p className="text-sm text-gray-400 text-center py-8">
              No candidate funnel data available.
            </p>
          )}
        </section>

        {/* CHARTS SECTION */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5 min-w-0">
          {/* HIRING SUCCESS RATE */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 lg:p-6 shadow-sm min-w-0">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Hiring Success Rate
              </h2>

              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Overall recruitment distribution
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8 py-6">
              <div className="w-full max-w-[220px] flex justify-center">
                <PieChart data={pieData} />
              </div>

              <div className="flex flex-col gap-4 w-full sm:w-auto">
                {pieData.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-6"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: item.color }}
                      />

                      <span className="text-sm text-gray-600">{item.label}</span>
                    </div>

                    <span className="text-sm font-bold text-gray-900">
                      {item.value}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* MONTHLY HIRING TRENDS */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 lg:p-6 shadow-sm min-w-0">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Monthly Hiring Trends
              </h2>

              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Monthly recruitment performance
              </p>
            </div>

            <div className="w-full min-w-0 mt-6">
              <LineChart data={trendsData} />
            </div>

            {trendsData?.series?.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mt-4">
                {trendsData.series.map((series) => (
                  <div
                    key={series.label}
                    className="flex items-center gap-2 min-w-0"
                  >
                    <span
                      className="w-5 h-1 rounded-full flex-shrink-0"
                      style={{ backgroundColor: series.color || "#3B82F6" }}
                    />

                    <span className="text-xs text-gray-600 font-medium">
                      {series.label}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* COLLEGE-WISE HIRING REPORT */}
        <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden min-w-0">
          {/* TABLE HEADER */}
          <div className="p-4 sm:p-5 lg:p-6 border-b border-gray-100">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-gray-900">
                  College-wise Hiring Report
                </h2>

                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  Recruitment performance across institutions
                </p>
              </div>

              {/* TABLE CONTROLS */}
              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] xl:flex items-stretch sm:items-center gap-2 sm:gap-3 w-full xl:w-auto">
                {/* SEARCH */}
                <div className="relative min-w-0">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                    <SearchIcon />
                  </span>

                  <input
                    type="text"
                    placeholder="Search colleges..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="w-full sm:w-52 pl-9 pr-3 py-2.5 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-50 transition-colors"
                  />
                </div>

                {/* FILTER */}
                <div className="relative min-w-0" ref={filterRef}>
                  <button
                    type="button"
                    onClick={() => setFilterDropdownOpen((previous) => !previous)}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <svg
                      className="w-4 h-4 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3 4h18l-7 8v7l-4 2v-9L3 4z"
                      />
                    </svg>
                    Filter
                    {minRateFilter > 0 && (
                      <span className="text-blue-600">{minRateFilter}%+</span>
                    )}
                  </button>

                  {filterDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-48 max-w-[calc(100vw-2rem)] bg-white border border-gray-200 rounded-xl shadow-xl z-40 py-1.5">
                      <p className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                        Minimum Success Rate
                      </p>

                      {[
                        { label: "Show All", value: 0 },
                        { label: "Above 10%", value: 10 },
                        { label: "Above 12%", value: 12 },
                        { label: "Above 13%", value: 13 },
                      ].map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => {
                            setMinRateFilter(option.value);
                            setFilterDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors ${
                            minRateFilter === option.value
                              ? "bg-blue-50 text-blue-600 font-semibold"
                              : "text-gray-600 hover:bg-gray-50"
                          }`}
                        >
                          {option.label}
                          {minRateFilter === option.value && <span>✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* EXPORT */}
                <button
                  type="button"
                  onClick={exportReport}
                  className="w-full xl:w-auto flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-colors whitespace-nowrap"
                >
                  <DownloadIcon />
                  Export PDF
                </button>
              </div>
            </div>
          </div>

          {/* DESKTOP / TABLET: TABLE */}
          <div className="hidden md:block w-full overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm text-left">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-5 sm:px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">
                    College
                  </th>

                  {TABLE_COLUMNS.map((column) => (
                    <th
                      key={column.key}
                      onClick={() => handleSort(column.key)}
                      className="px-4 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider cursor-pointer hover:text-blue-600 select-none whitespace-nowrap"
                    >
                      {column.label}

                      <span
                        className={`ml-1 ${
                          sortCol === column.key
                            ? "text-blue-600"
                            : "text-gray-300"
                        }`}
                      >
                        {sortCol === column.key
                          ? sortDir === "desc"
                            ? "↓"
                            : "↑"
                          : "↕"}
                      </span>
                    </th>
                  ))}

                  <th className="px-5 sm:px-6 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">
                    Success Rate
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {paginatedData.length > 0 ? (
                  paginatedData.map((row, index) => (
                    <tr
                      key={row.id || row.college || index}
                      className="hover:bg-blue-50/40 transition-colors"
                    >
                      <td className="px-5 sm:px-6 py-4 font-semibold text-gray-800 whitespace-nowrap">
                        {row.college || "Unknown College"}
                      </td>

                      <td className="px-4 py-4 text-right text-gray-600">
                        {row.applied ?? 0}
                      </td>

                      <td className="px-4 py-4 text-right text-gray-600">
                        {row.screened ?? 0}
                      </td>

                      <td className="px-4 py-4 text-right text-gray-600">
                        {row.trained ?? 0}
                      </td>

                      <td className="px-4 py-4 text-right text-gray-600">
                        {row.shortlisted ?? 0}
                      </td>

                      <td className="px-4 py-4 text-right font-semibold text-gray-800">
                        {row.selected ?? 0}
                      </td>

                      <td className="px-5 sm:px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-14 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-cyan-500 rounded-full"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(0, Number(row.rate) || 0)
                                )}%`,
                              }}
                            />
                          </div>

                          <span className="text-xs font-semibold text-cyan-700 w-12 text-right">
                            {Number(row.rate || 0).toFixed(1)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="text-center py-12 px-4">
                      <div className="flex flex-col items-center text-gray-400">
                        <SearchIcon />

                        <p className="text-sm font-medium mt-3">
                          No colleges found
                        </p>

                        <p className="text-xs mt-1">
                          Try changing your search or filter.
                        </p>

                        {(search || minRateFilter > 0) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearch("");
                              setMinRateFilter(0);
                            }}
                            className="mt-3 text-xs font-semibold text-blue-600 hover:text-blue-700"
                          >
                            Clear filters
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* PHONE: CARDS */}
          <div className="block md:hidden p-3 space-y-3">
            {paginatedData.length > 0 ? (
              paginatedData.map((row, index) => {
                const rate = Math.min(100, Math.max(0, Number(row.rate) || 0));

                return (
                  <div
                    key={row.id || row.college || index}
                    className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[15px] font-semibold text-gray-900 break-words min-w-0">
                        {row.college || "Unknown College"}
                      </p>
                      <span className="shrink-0 text-xs font-semibold text-cyan-700 bg-cyan-50 border border-cyan-100 px-2.5 py-1 rounded-full">
                        {Number(row.rate || 0).toFixed(1)}%
                      </span>
                    </div>

                    <div className="mt-3 w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-cyan-500 rounded-full"
                        style={{ width: `${rate}%` }}
                      />
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-3 border-t border-gray-100 pt-3">
                      {[
                        { label: "Applied", value: row.applied },
                        { label: "Screened", value: row.screened },
                        { label: "Trained", value: row.trained },
                        { label: "Shortlisted", value: row.shortlisted },
                        { label: "Selected", value: row.selected, strong: true },
                      ].map((item) => (
                        <div key={item.label} className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                            {item.label}
                          </p>
                          <p
                            className={`mt-0.5 text-sm ${
                              item.strong
                                ? "font-bold text-gray-900"
                                : "font-medium text-gray-700"
                            }`}
                          >
                            {item.value ?? 0}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex flex-col items-center text-gray-400 py-10 text-center">
                <SearchIcon />

                <p className="text-sm font-medium mt-3">No colleges found</p>

                <p className="text-xs mt-1">
                  Try changing your search or filter.
                </p>

                {(search || minRateFilter > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setMinRateFilter(0);
                    }}
                    className="mt-3 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>

          {/* TABLE FOOTER / PAGINATION */}
          <div className="px-4 sm:px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-gray-500 text-center sm:text-left">
              Showing{" "}
              <strong className="text-gray-700">
                {filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}
                {" - "}
                {Math.min(currentPage * PAGE_SIZE, filtered.length)}
              </strong>{" "}
              of <strong className="text-gray-700">{filtered.length}</strong>{" "}
              colleges
            </p>

            <div className="flex items-center gap-1 flex-wrap justify-center">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setPage((previous) => Math.max(1, previous - 1))}
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Previous page"
              >
                ←
              </button>

              {Array.from({ length: totalPages }, (_, index) => index + 1)
                .filter(
                  (number) =>
                    number === 1 ||
                    number === totalPages ||
                    Math.abs(number - currentPage) <= 1
                )
                .map((number, index, visiblePages) => (
                  <span key={number} className="contents">
                    {index > 0 && number - visiblePages[index - 1] > 1 && (
                      <span className="px-1 text-gray-400">...</span>
                    )}

                    <button
                      type="button"
                      onClick={() => setPage(number)}
                      className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                        currentPage === number
                          ? "bg-blue-600 text-white"
                          : "border border-gray-200 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {number}
                    </button>
                  </span>
                ))}

              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() =>
                  setPage((previous) => Math.min(totalPages, previous + 1))
                }
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Next page"
              >
                →
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
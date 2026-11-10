
import { useState, useRef, useEffect, useMemo } from "react";
import { useCompanyReports } from "../hooks/useCompanyReports";

// CONSTANTS
const PERIOD_OPTIONS = [
  "Q1 2026",
  "Q2 2026",
  "Year to Date",
  "Custom",
];

const TABLE_COLUMNS = [
  { key: "applied", label: "Applied" },
  { key: "screened", label: "Screened" },
  { key: "trained", label: "Trained" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "selected", label: "Selected" },
];

const PAGE_SIZE = 8;

// REUSABLE SVG ICON
function DownloadIcon({ className = "w-4 h-4" }) {
  return (
    <svg
      className={className}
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
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        className="flex items-center justify-between gap-3 min-w-[125px] px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-700 font-medium hover:border-blue-300 hover:bg-gray-50 transition-colors"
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
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m19 9-7 7-7-7"
          />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1.5">
          {PERIOD_OPTIONS.map((option) => (
            <button
              type="button"
              key={option}
              onClick={() => {
                setPeriod(option);
                setOpen(false);
              }}
              className={`w-full flex items-center justify-between px-4 py-2.5 text-sm text-left transition-colors ${
                period === option
                  ? "text-blue-600 bg-blue-50 font-semibold"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              {option}

              {period === option && (
                <span className="text-blue-600">✓</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// FUNNEL BAR
function FunnelBar({ stage, maxCount }) {
  const count = Number(stage.count) || 0;
  const width =
    maxCount > 0 ? Math.min((count / maxCount) * 100, 100) : 0;

  return (
    <div className="mb-6 last:mb-0">
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-sm font-semibold text-gray-700 truncate">
          {stage.label}
        </span>

        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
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

  const worst = funnelStages.reduce((previous, current) =>
    (Number(current.drop) || 0) > (Number(previous.drop) || 0)
      ? current
      : previous
  );

  const index = funnelStages.indexOf(worst);
  const previousStage = index > 0 ? funnelStages[index - 1] : null;

  return (
    <div className="mt-6 flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-xl p-4">
      <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex-shrink-0">
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="10" />
          <path
            strokeLinecap="round"
            d="M12 16v-4m0-4h.01"
          />
        </svg>
      </span>

      <div>
        <p className="text-sm font-semibold text-amber-900 mb-1">
          Key recruitment insight
        </p>

        <p className="text-xs sm:text-sm text-amber-800 leading-relaxed">
          The largest drop-off occurs between{" "}
          <strong>{previousStage?.label || "Applied"}</strong> and{" "}
          <strong>{worst.label}</strong> stages ({worst.drop || 0}%).
          Review this stage to identify opportunities to improve
          candidate conversion.
        </p>
      </div>
    </div>
  );
}

<<<<<<< HEAD
// PIE CHART DRAWING COMPONENT

function DistributionBars({ data }) {
  return (
    <div className="w-full flex flex-col justify-center gap-6 px-2 sm:px-5 py-5">
      {data.map((item) => (
        <div key={item.label} className="w-full">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm font-semibold text-gray-600">
              {item.label}
            </span>
            <span className="text-sm font-bold text-gray-800">
              {item.value}%
            </span>
          </div>

          <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${item.value}%`,
                backgroundColor: item.color
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}


// BAR CHART COMPONENT
function BarChart({ data }) {
  const W = 420, H = 220;
  const padL = 36, padR = 12, padT = 16, padB = 30;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const allVals = data.series.flatMap((s) => s.values);
  const maxVal = Math.max(10, Math.ceil(Math.max(...allVals) / 10) * 10);
  const yTicks = [
    0,
    Math.round(maxVal / 4),
    Math.round(maxVal / 2),
    Math.round((3 * maxVal) / 4),
    maxVal
  ];

  const groupWidth = chartW / data.months.length;
  const barGap = 3;
  const barWidth = Math.min(
    18,
    (groupWidth * 0.75 - barGap * (data.series.length - 1)) / data.series.length
  );
  const totalBarsWidth =
    data.series.length * barWidth + (data.series.length - 1) * barGap;

  const yPos = (v) => padT + chartH - (v / maxVal) * chartH;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      {yTicks.map((t) => (
        <g key={t}>
          <line
            x1={padL}
            y1={yPos(t)}
            x2={W - padR}
            y2={yPos(t)}
            stroke="#E2E8F0"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
          <text
            x={padL - 6}
            y={yPos(t) + 3}
            textAnchor="end"
            fontSize="9"
            fill="#94A3B8"
          >
            {t}
          </text>
        </g>
      ))}

      {data.months.map((month, monthIndex) => {
        const centerX = padL + groupWidth * (monthIndex + 0.5);
        const startX = centerX - totalBarsWidth / 2;

        return (
          <g key={month}>
            {data.series.map((series, seriesIndex) => {
              const value = series.values[monthIndex] || 0;
              const barHeight = (value / maxVal) * chartH;
              const x = startX + seriesIndex * (barWidth + barGap);

              return (
                <rect
                  key={series.label}
                  x={x}
                  y={yPos(value)}
                  width={barWidth}
                  height={barHeight}
                  rx="3"
                  fill={series.color}
                />
              );
            })}

            <text
              x={centerX}
              y={H - 6}
              textAnchor="middle"
              fontSize="9"
              fill="#94A3B8"
            >
              {month}
            </text>
          </g>
        );
      })}
    </svg>
  );
}


// MAIN PAGE
=======
// PIE CHART
function PieChart({ data }) {
  const total = data.reduce(
    (sum, item) => sum + (Number(item.value) || 0),
    0
  );

  const cx = 110;
  const cy = 110;
  const radius = 82;
  let startAngle = -90;

  const toRadians = (degrees) => (degrees * Math.PI) / 180;

  const slices = data.map((item) => {
    const angle =
      total > 0 ? (item.value / total) * 360 : 0;

    const start = startAngle;
    const end = startAngle + angle;
    startAngle = end;

    const x1 = cx + radius * Math.cos(toRadians(start));
    const y1 = cy + radius * Math.sin(toRadians(start));

    const x2 = cx + radius * Math.cos(toRadians(end));
    const y2 = cy + radius * Math.sin(toRadians(end));

    const largeArc = angle > 180 ? 1 : 0;

    return {
      ...item,
      path:
        angle >= 360
          ? `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy + radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy - radius} Z`
          : `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`,
    };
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
        {total}%
      </text>

      <text
        x={cx}
        y={cy + 15}
        textAnchor="middle"
        fontSize="10"
        fill="#6B7280"
      >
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
        const points = series.values
          .map(
            (value, index) =>
              `${xPosition(index)},${yPosition(value)}`
          )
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

            {series.values.map((value, index) => (
              <circle
                key={index}
                cx={xPosition(index)}
                cy={yPosition(value)}
                r="3.5"
                fill="white"
                stroke={series.color || "#3B82F6"}
                strokeWidth="2"
              />
            ))}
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
  );
}

// KPI CARD
function KpiCard({ label, value, description, color }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-sm hover:shadow-md transition-shadow min-w-0">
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

// MAIN REPORTS PAGE
>>>>>>> 013884dc (Improve Comapny Module  UI and responsiveness)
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
      if (
        filterRef.current &&
        !filterRef.current.contains(event.target)
      ) {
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
        (row.college || "")
          .toLowerCase()
          .includes(search.toLowerCase().trim())
      )
      .filter(
        (row) => (Number(row.rate) || 0) >= minRateFilter
      )
      .sort((a, b) => {
        const first = Number(a[sortCol]) || 0;
        const second = Number(b[sortCol]) || 0;

        return sortDir === "desc"
          ? second - first
          : first - second;
      });
  }, [collegeData, search, minRateFilter, sortCol, sortDir]);

  // RESET PAGE WHEN FILTERS CHANGE
  useEffect(() => {
    setPage(1);
  }, [search, minRateFilter, sortCol, sortDir]);

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const paginatedData = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleSort = (column) => {
    if (sortCol === column) {
      setSortDir((previous) =>
        previous === "desc" ? "asc" : "desc"
      );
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
    Number(
      funnelData.find((item) => item.label === "Applied")?.count
    ) || 0;

  const totalSelected =
    Number(
      funnelData.find((item) => item.label === "Selected")?.count
    ) || 0;

  const selectionPercentage =
    totalApplied > 0
      ? Math.round((totalSelected / totalApplied) * 100)
      : 0;

  // PIE CHART DATA
  const rejectedPct = 19;
  const hiredPct = Math.min(selectionPercentage, 100);
  const processPct = Math.max(0, 100 - hiredPct - rejectedPct);

  const pieData = [
    {
      label: "In Process",
      value: processPct,
      color: "#3B82F6",
    },
    {
      label: "Hired",
      value: hiredPct,
      color: "#10B981",
    },
    {
      label: "Rejected",
      value: rejectedPct,
      color: "#94A3B8",
    },
  ];

  const maxFunnelCount =
    funnelData.length > 0
      ? Math.max(
          ...funnelData.map((item) => Number(item.count) || 0),
          1
        )
      : 1;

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

      {/* PAGE HEADER - FULL WIDTH */}
      <header className="w-full bg-white border-b border-gray-200">
        <div className="w-full px-5 sm:px-7 lg:px-9 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
              Reports & Analytics
            </h1>

            <p className="text-sm text-gray-500 mt-1">
              Comprehensive insights into your recruitment performance
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <PeriodDropdown
              period={period}
              setPeriod={setPeriod}
            />

            <button
              type="button"
              onClick={exportReport}
              className="inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors whitespace-nowrap"
            >
              <DownloadIcon />
              <span>Export Report</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <div className="w-full min-w-0 px-5 sm:px-7 lg:px-9 py-6 space-y-6">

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
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-gray-800">
                Recruitment Overview
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                Key performance indicators
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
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
        <section className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-sm">
          <div className="mb-6">
            <h2 className="text-base font-bold text-gray-900">
              Candidate Conversion Funnel
            </h2>

<<<<<<< HEAD
        {/* Hiring Success Rate + Monthly Hiring Trends */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
          {/* Hiring Success Rate (Pie) */}
          <div className="bg-white rounded-2xl border border-gray-100 p-3 sm:p-5 flex flex-col justify-between shadow-sm min-w-0">
            <div>
              <h2 className="text-xs sm:text-base font-bold text-gray-800 truncate mb-0.5">Hiring Success Rate</h2>
              <p className="text-[11px] sm:text-sm text-gray-400 truncate mb-3">Overall pipeline distribution</p>
            </div>
            <div className="flex items-center justify-center flex-1 min-h-[180px] sm:min-h-[220px]">
              <DistributionBars data={pieData} />
            </div>
          </div>

          {/* Monthly Hiring Trends (Bar) */}
          <div className="bg-white rounded-2xl border border-gray-100 p-3 sm:p-5 flex flex-col justify-between shadow-sm min-w-0">
            <div>
              <h2 className="text-xs sm:text-base font-bold text-gray-800 truncate mb-0.5">Monthly Hiring Trends</h2>
              <p className="text-[11px] sm:text-sm text-gray-400 truncate mb-3">Jan – May 2026</p>
            </div>
            <div className="w-full py-2 flex items-center">
              {trendsData && <BarChart data={trendsData} />}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 justify-start sm:pl-10">
              {trendsData && trendsData.series.map((s) => (
                <div key={s.label} className="flex items-center gap-1 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-sm inline-block flex-shrink-0" style={{ background: s.color }} />
                  <span className="text-[10px] sm:text-xs text-gray-500 font-medium truncate">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* College-wise Hiring Report */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-50 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-gray-800 truncate">College-wise hiring report</h2>
              <p className="text-xs sm:text-sm text-gray-400 truncate">Breakdown by institution across pipeline stages</p>
            </div>
             <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
              <div className="relative">
                <svg className="w-4 h-4 absolute left-2.5 top-2.5 text-gray-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <circle cx="11" cy="11" r="8" /><path strokeLinecap="round" d="M21 21l-4.35-4.35" />
                </svg>
                <input
                  type="text"
                  placeholder="Search colleges..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="text-xs sm:text-sm border border-gray-200 rounded-lg pl-8 pr-2 py-2 focus:outline-none focus:ring-2 focus:ring-blue-100 w-28 sm:w-44"
=======
            <p className="text-sm text-gray-500 mt-1">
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
>>>>>>> 013884dc (Improve Comapny Module  UI and responsiveness)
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
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">

          {/* HIRING SUCCESS RATE */}
          <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-sm min-w-0">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Hiring Success Rate
              </h2>

              <p className="text-sm text-gray-500 mt-1">
                Overall recruitment distribution
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-8 py-6">
              <PieChart data={pieData} />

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

                      <span className="text-sm text-gray-600">
                        {item.label}
                      </span>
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
          <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-sm min-w-0">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Monthly Hiring Trends
              </h2>

              <p className="text-sm text-gray-500 mt-1">
                Monthly recruitment performance
              </p>
            </div>

            <div className="w-full mt-6">
              <LineChart data={trendsData} />
            </div>

            {trendsData?.series?.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mt-4">
                {trendsData.series.map((series) => (
                  <div
                    key={series.label}
                    className="flex items-center gap-2"
                  >
                    <span
                      className="w-5 h-1 rounded-full"
                      style={{
                        backgroundColor: series.color || "#3B82F6",
                      }}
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
          <div className="p-5 sm:p-6 border-b border-gray-100">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-gray-900">
                  College-wise Hiring Report
                </h2>

                <p className="text-sm text-gray-500 mt-1">
                  Recruitment performance across institutions
                </p>
              </div>

              {/* TABLE CONTROLS */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">

                {/* SEARCH */}
                <div className="relative flex-1 sm:flex-none">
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
                <div className="relative" ref={filterRef}>
                  <button
                    type="button"
                    onClick={() =>
                      setFilterDropdownOpen((previous) => !previous)
                    }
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
                      <span className="text-blue-600">
                        {minRateFilter}%+
                      </span>
                    )}
                  </button>

                  {filterDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-gray-200 rounded-xl shadow-xl z-40 py-1.5">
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

                          {minRateFilter === option.value && (
                            <span>✓</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* EXPORT */}
                <button
                  type="button"
                  onClick={exportReport}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-colors whitespace-nowrap"
                >
                  <DownloadIcon />
                  Export CSV
                </button>
              </div>
            </div>
          </div>

          {/* RESPONSIVE TABLE */}
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm text-left">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-5 sm:px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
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
                      <td className="px-5 sm:px-6 py-4 font-semibold text-gray-800">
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
                    <td
                      colSpan={7}
                      className="text-center py-12 px-4"
                    >
                      <div className="text-gray-400">
                        <SearchIcon />

                        <p className="text-sm font-medium mt-3">
                          No colleges found
                        </p>

                        <p className="text-xs mt-1">
                          Try changing your search or filter.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* TABLE FOOTER / PAGINATION */}
          <div className="px-5 sm:px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-gray-500">
              Showing{" "}
              <strong className="text-gray-700">
                {filtered.length === 0
                  ? 0
                  : (currentPage - 1) * PAGE_SIZE + 1}
                {" - "}
                {Math.min(currentPage * PAGE_SIZE, filtered.length)}
              </strong>{" "}
              of{" "}
              <strong className="text-gray-700">
                {filtered.length}
              </strong>{" "}
              colleges
            </p>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() =>
                  setPage((previous) => Math.max(1, previous - 1))
                }
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Previous page"
              >
                ←
              </button>

              {Array.from(
                { length: totalPages },
                (_, index) => index + 1
              )
                .filter(
                  (number) =>
                    number === 1 ||
                    number === totalPages ||
                    Math.abs(number - currentPage) <= 1
                )
                .map((number, index, visiblePages) => (
                  <span key={number} className="contents">
                    {index > 0 &&
                      number - visiblePages[index - 1] > 1 && (
                        <span className="px-1 text-gray-400">
                          ...
                        </span>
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
                  setPage((previous) =>
                    Math.min(totalPages, previous + 1)
                  )
                }
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Next page"
              >
                →
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

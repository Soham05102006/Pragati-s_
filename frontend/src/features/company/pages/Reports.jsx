import { useState, useRef, useEffect, useMemo } from "react";
import { BarChart3 } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import api from "../../../services/api";
import { useCompanyReports } from "../hooks/useCompanyReports";
import { useCandidates } from "../candidates/hooks/useCandidates";

/* =====================================================================
   SAME DATA SOURCE + SAME STAGE LOGIC AS THE DASHBOARD FUNNEL
   (candidates come from useCandidates, stages from candidate.status)
   ===================================================================== */

/* Logo used in the PDF header */
const LOGO_URL =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQGmEkG07yI9ll_AfanlIu8bp5uF7mElCQXZsRWrLxBmw&s=10";

/* Candidate pipeline (your real statuses) */
const STAGES = [
  { key: "applied", rank: 0 },
  { key: "shortlisted", rank: 1 },
  { key: "assessment", rank: 2 },
  { key: "interview", rank: 3 },
  { key: "training", rank: 4 },
  { key: "selection", rank: 5 },
  { key: "offered", rank: 6 },
];

const ALIASES = {
  selected: "selection",
  offer: "offered",
  tested: "assessment",
  trained: "training",
};

/* Funnel bars: same names / same rules / same colors as dashboard */
const FUNNEL_BARS = [
  { key: "applied", label: "Applied", rank: null, color: "#6366f1" },
  { key: "screened", label: "Screened", rank: 2, color: "#8b5cf6" },
  { key: "trained", label: "Trained", rank: 4, color: "#06b6d4" },
  { key: "shortlisted", label: "Shortlisted", rank: 5, color: "#f59e0b" },
  { key: "selection", label: "Selection", rank: 5, color: "#22c55e" },
];

const TABLE_COLUMNS = FUNNEL_BARS.map((b) => ({ key: b.key, label: b.label }));

const PAGE_SIZE = 8;

const PERIOD_OPTIONS = [
  "All Time",
  "Q1 2026",
  "Q2 2026",
  "Q3 2026",
  "Q4 2026",
  "Year to Date",
];

const RATE_FILTERS = [
  { label: "Show All", value: 0 },
  { label: "Above 10%", value: 10 },
  { label: "Above 25%", value: 25 },
  { label: "Above 50%", value: 50 },
];

/* ---------- safe helpers ---------- */

const num = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const fmt = (value) => num(value).toLocaleString("en-IN");

const toArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.rows)) return data.rows;
  return [];
};

const keyOf = (c) =>
  String(c?.id ?? c?.candidateId ?? c?.email ?? `${c?.name}|${c?.college}`);

const stageKeyOf = (candidate) => {
  const raw = String(candidate?.status ?? candidate?.stage ?? "")
    .trim()
    .toLowerCase();
  const key = ALIASES[raw] ?? raw;
  if (key === "rejected") return "rejected";
  return STAGES.some((s) => s.key === key) ? key : "applied";
};

const rankOfKey = (key) =>
  key === "rejected" ? -1 : STAGES.find((s) => s.key === key)?.rank ?? 0;

const dateOf = (c) =>
  c?.updatedAt ??
  c?.updated_at ??
  c?.appliedAt ??
  c?.applied_at ??
  c?.createdAt ??
  c?.created_at ??
  c?.appliedDate ??
  null;

const timeOf = (c) => {
  const value = dateOf(c);
  if (!value) return 0;
  const stamp = new Date(value).getTime();
  return Number.isNaN(stamp) ? 0 : stamp;
};

/* Count the 5 funnel numbers for any group of ranks */
const countFunnel = (ranks) => {
  const result = {};
  FUNNEL_BARS.forEach((bar) => {
    result[bar.key] =
      bar.rank === null ? ranks.length : ranks.filter((r) => r >= bar.rank).length;
  });
  return result;
};

const periodRange = (period) => {
  const year = 2026;
  switch (period) {
    case "Q1 2026":
      return [new Date(year, 0, 1).getTime(), new Date(year, 3, 1).getTime()];
    case "Q2 2026":
      return [new Date(year, 3, 1).getTime(), new Date(year, 6, 1).getTime()];
    case "Q3 2026":
      return [new Date(year, 6, 1).getTime(), new Date(year, 9, 1).getTime()];
    case "Q4 2026":
      return [new Date(year, 9, 1).getTime(), new Date(year + 1, 0, 1).getTime()];
    case "Year to Date":
      return [new Date(new Date().getFullYear(), 0, 1).getTime(), Date.now() + 1];
    default:
      return null; // All Time
  }
};

/* ---------- PDF EXPORT (used by BOTH export buttons) ---------- */

/* Loads the logo from its URL and returns { data, w, h } (or null if it fails) */
const loadImage = (url) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resolve({
          data: canvas.toDataURL("image/jpeg", 0.95),
          w: img.naturalWidth,
          h: img.naturalHeight,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

/* "3 December 2026 at 05:11 pm" */
const formatGenerated = (d = new Date()) => {
  const date = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = d
    .toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })
    .toLowerCase();
  return `${date} at ${time}`;
};

/* Exact same look as the candidates_list PDF:
   A4, 30pt margins, logo 150pt wide, title 18pt bold, meta 10pt,
   table header 7.5pt bold on blue, table body 7pt, zebra rows */
const BLUE = [37, 99, 235];
const ZEBRA = [248, 250, 252];
const ROW_LINE = [226, 232, 240];
const RULE = [203, 213, 225];

const buildReportPdf = async ({
  period,
  totalApplied,
  totalSelected,
  selectionRatio,
  kpiItems,
  funnelData,
  collegeRows,
}) => {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 30;

  /* ---- LOGO (max 150pt wide, top-left) ---- */
  const logo = await loadImage(LOGO_URL);
  if (logo) {
    const maxW = 150;
    const maxH = 44;
    const scale = Math.min(maxW / logo.w, maxH / logo.h);
    doc.addImage(logo.data, "JPEG", marginX, 28, logo.w * scale, logo.h * scale);
  } else {
    /* fallback text logo if the image can't be loaded */
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.setTextColor(249, 115, 22);
    doc.text("UPTO", marginX, 52);
    const w = doc.getTextWidth("UPTO");
    doc.setTextColor(20, 184, 166);
    doc.text("SKILLS", marginX + w, 52);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.text("Let's Make Freshers Employable!", marginX, 64);
  }

  /* ---- TITLE (18pt bold, centered) ---- */
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(17, 24, 39);
  doc.text("Reports & Analytics", pageW / 2, 99.5, { align: "center" });

  /* ---- META (10pt) ---- */
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Generated: ${formatGenerated()}`, marginX, 124.4);
  doc.text(`Total Records: ${totalApplied}   |   Period: ${period}`, marginX, 138.4);

  /* ---- divider line ---- */
  doc.setDrawColor(...RULE);
  doc.setLineWidth(1);
  doc.line(marginX, 150, pageW - marginX, 150);

  let y = 162;

  /* shared table look (header 7.5pt bold on blue, body 7pt) */
  const baseTable = {
    theme: "plain",
    margin: { left: marginX, right: marginX, bottom: 40 },
    styles: {
      font: "helvetica",
      fontSize: 7,
      cellPadding: { top: 5, bottom: 5, left: 3, right: 3 },
      textColor: [31, 41, 55],
      lineColor: ROW_LINE,
      lineWidth: { bottom: 0.5 },
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: BLUE,
      textColor: 255,
      fontStyle: "bold",
      fontSize: 7.5,
      cellPadding: { top: 5.5, bottom: 5.5, left: 3, right: 3 },
    },
    alternateRowStyles: { fillColor: ZEBRA },
  };

  const sectionTitle = (text) => {
    if (y > pageH - 110) {
      doc.addPage();
      y = 40;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(17, 24, 39);
    doc.text(text, marginX, y + 8);
    y += 16;
  };

  /* ---- 1. OVERVIEW ---- */
  sectionTitle("Recruitment Overview");
  autoTable(doc, {
    ...baseTable,
    startY: y,
    head: [["Metric", "Value", "Description"]],
    body: [
      ["Total Applied", fmt(totalApplied), "All candidates in this period"],
      ["Total Selection", fmt(totalSelected), "Successful drive selections"],
      ["Selection Ratio", `${selectionRatio}%`, "Application to selection"],
      ...kpiItems
        .filter(
          (k) =>
            k.label !== "Total Selection" && k.label !== "Selection Ratio"
        )
        .map((k) => [k.label, k.value, k.description]),
    ],
    columnStyles: { 1: { fontStyle: "bold" } },
  });
  y = doc.lastAutoTable.finalY + 22;

  /* ---- 2. FUNNEL ---- */
  sectionTitle("Candidate Conversion Funnel");
  autoTable(doc, {
    ...baseTable,
    startY: y,
    head: [["S.No", "Stage", "Candidates", "% of Previous Stage", "Drop %"]],
    body: funnelData.map((s, i) => [
      i + 1,
      s.label,
      fmt(s.count),
      `${s.pct ?? 0}%`,
      s.drop === null || s.drop === undefined ? "-" : `${s.drop}%`,
    ]),
    columnStyles: {
      0: { cellWidth: 40 },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
    },
    didParseCell: (data) => {
      if (data.section === "head" && [2, 3, 4].includes(data.column.index)) {
        data.cell.styles.halign = "right";
      }
    },
  });
  y = doc.lastAutoTable.finalY + 22;

  /* ---- 3. COLLEGE-WISE ---- */
  sectionTitle("College-wise Hiring Report");
  autoTable(doc, {
    ...baseTable,
    startY: y,
    head: [
      [
        "S.No",
        "College",
        ...TABLE_COLUMNS.map((c) => c.label),
        "Success Rate",
      ],
    ],
    body:
      collegeRows.length > 0
        ? collegeRows.map((r, i) => [
            i + 1,
            r.college || "Unknown College",
            ...TABLE_COLUMNS.map((c) => r[c.key] ?? 0),
            `${Number(r.rate || 0).toFixed(1)}%`,
          ])
        : [["", "No colleges found", "", "", "", "", "", ""]],
    columnStyles: {
      0: { cellWidth: 36 },
      1: { cellWidth: "auto" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right", fontStyle: "bold" },
      7: { halign: "right" },
    },
    didParseCell: (data) => {
      if (data.section === "head" && data.column.index >= 2) {
        data.cell.styles.halign = "right";
      }
    },
  });

  /* ---- FOOTER (page numbers) ---- */
  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(156, 163, 175);
    doc.text(`Page ${i} of ${pages}`, pageW - marginX, pageH - 20, {
      align: "right",
    });
    doc.text("UptoSkills - Reports & Analytics", marginX, pageH - 20);
  }

  return doc;
};

/* Clears a chart's selected item when the user taps / clicks outside it
   (pointer + touch, so it works on phone / tablet / iPad) */
const useOutsideTap = (ref, onOutside) => {
  useEffect(() => {
    const handler = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onOutside();
    };
    document.addEventListener("pointerdown", handler);
    document.addEventListener("touchstart", handler, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [ref, onOutside]);
};

// HEADER (same design as Offer Management header)
function ReportsHeader({ totalApplied, totalHired, selectionRatio }) {
  const stats = [
    { label: "Total applied", value: totalApplied },
    { label: "Total selection", value: totalHired },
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
        /* side-by-side only on laptop / desktop */
        @media (min-width: 1024px) {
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
        @media print {
          .no-print { display: none !important; }
        }
      `}</style>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 dark:opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.16) 1.5px, transparent 1.5px)",
          backgroundSize: "22px 22px",
        }}
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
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
    return () => document.removeEventListener("mousedown", handleOutsideClick);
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

// FUNNEL BAR (gradient bar, grows from 0 on load)
function FunnelBar({ stage, maxCount, index = 0 }) {
  const count = Number(stage.count) || 0;
  const target = maxCount > 0 ? Math.min((count / maxCount) * 100, 100) : 0;
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setWidth(target), 80 + index * 110);
    return () => clearTimeout(t);
  }, [target, index]);

  const color = stage.color || "#3B82F6";

  return (
    <div className="mb-6 last:mb-0">
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-700 truncate">
          <span
            className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ background: color, boxShadow: `0 0 8px ${color}99` }}
          />
          {stage.label}
        </span>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs sm:text-sm text-gray-500 whitespace-nowrap">
            <strong style={{ color }}>{count.toLocaleString("en-IN")}</strong> ({stage.pct ?? 0}%)
          </span>

          {stage.drop !== null && stage.drop !== undefined && (
            <span
              className="text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap border"
              style={
                stage.drop > 0
                  ? { color: "#f87171", background: "#ef444418", borderColor: "#ef444455" }
                  : { color: "#34d399", background: "#10b98118", borderColor: "#10b98155" }
              }
            >
              {stage.drop > 0 ? `↓ ${stage.drop}%` : "No drop"}
            </span>
          )}
        </div>
      </div>

      <div className="w-full h-3 sm:h-4 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            width: `${count > 0 ? Math.max(width, 2) : 0}%`,
            background: `linear-gradient(90deg, ${color}88, ${color})`,
            boxShadow: `0 0 14px ${color}66`,
            transition: "width 0.9s cubic-bezier(0.2, 0.8, 0.2, 1)",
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

  // nothing is dropping -> no insight to show
  if (!(Number(worst.drop) > 0)) return null;

  const index = funnelStages.indexOf(worst);
  const previousStage = index > 0 ? funnelStages[index - 1] : null;

  return (
    <div
      className="mt-6 flex items-start gap-3 rounded-xl p-3 sm:p-4"
      style={{ background: "#f59e0b14", border: "1px solid #f59e0b55" }}
    >
      <span
        className="flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0"
        style={{ background: "#f59e0b26", color: "#f59e0b" }}
      >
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
        <p className="text-sm font-semibold mb-1" style={{ color: "#f59e0b" }}>
          Key recruitment insight
        </p>
        <p className="text-xs sm:text-sm leading-relaxed text-gray-600">
          The largest drop-off occurs between{" "}
          <strong style={{ color: "#f59e0b" }}>{previousStage?.label || "Applied"}</strong> and{" "}
          <strong style={{ color: "#f59e0b" }}>{worst.label}</strong> stages ({worst.drop}%).
          Review this stage to identify opportunities to improve candidate conversion.
        </p>
      </div>
    </div>
  );
}

// DONUT CHART (segments with gaps; hover on laptop, TAP on phone / iPad)
function PieChart({ data, centerValue, centerLabel }) {
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);

  /* tap outside the chart -> clear selection */
  useOutsideTap(svgRef, () => setHover(null));

  const cx = 110;
  const cy = 110;
  const R = 78;
  const BASE = 26;
  const HOVER = 34;

  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  if (total === 0) {
    return (
      <svg viewBox="0 0 220 220" className="w-full max-w-[220px] h-auto text-gray-900">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#94a3b855" strokeWidth={BASE} />
        <text x={cx} y={cy + 4} textAnchor="middle" fontSize="12" fill="#94a3b8">
          No data
        </text>
      </svg>
    );
  }

  const visible = data.filter((item) => (Number(item.value) || 0) > 0);
  const gap = visible.length > 1 ? 3 : 0;

  const polar = (angle) => ({
    x: cx + R * Math.cos((angle * Math.PI) / 180),
    y: cy + R * Math.sin((angle * Math.PI) / 180),
  });

  let cursor = -90;
  const slices = visible.map((item) => {
    const span = ((Number(item.value) || 0) / total) * 360;
    const start = cursor + gap / 2;
    const end = cursor + span - gap / 2;
    cursor += span;

    const p1 = polar(start);
    const p2 = polar(end);
    const large = end - start > 180 ? 1 : 0;

    return {
      ...item,
      full: visible.length === 1,
      path: `M ${p1.x} ${p1.y} A ${R} ${R} 0 ${large} 1 ${p2.x} ${p2.y}`,
    };
  });

  const active = slices.find((s) => s.label === hover);

  /* ONE handler for mouse hover, finger tap and finger drag:
     find which slice is under the pointer (works on laptop, phone, tablet, iPad) */
  const pick = (clientX, clientY, clearOnMiss) => {
    const el = document.elementFromPoint(clientX, clientY);
    const label = el?.getAttribute?.("data-label");
    if (label) setHover(label);
    else if (clearOnMiss) setHover(null);
  };
  const onPointer = (e) => pick(e.clientX, e.clientY, e.pointerType === "mouse");
  const onTouch = (e) => {
    const t = e.touches?.[0];
    if (t) pick(t.clientX, t.clientY, false);
  };

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 220 220"
      className="w-full max-w-[220px] h-auto text-gray-900"
      style={{ WebkitTapHighlightColor: "transparent" }}
      role="img"
      aria-label="Hiring success rate distribution"
      onPointerDown={onPointer}
      onPointerMove={onPointer}
      onTouchStart={onTouch}
      onTouchMove={onTouch}
      onClick={onPointer}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHover(null);
      }}
    >
      <style>{`
        @keyframes rdIn { from { opacity: 0; } to { opacity: 1; } }
        .rd-slice { animation: rdIn 0.7s ease both; transition: stroke-width 0.2s ease, opacity 0.2s ease; cursor: pointer; touch-action: manipulation; }
        @media (prefers-reduced-motion: reduce) { .rd-slice { animation: none; } }
      `}</style>

      {/* slice gradients (flat colour -> slightly lighter, no glow) */}
      <defs>
        {slices.map((slice, i) => (
          <linearGradient
            key={`g-${slice.label}`}
            id={`rdGrad${i}`}
            gradientUnits="userSpaceOnUse"
            x1="20"
            y1="20"
            x2="200"
            y2="200"
          >
            <stop offset="0%" stopColor={slice.color} stopOpacity="0.7" />
            <stop offset="100%" stopColor={slice.color} stopOpacity="1" />
          </linearGradient>
        ))}
      </defs>

      {slices.map((slice, i) => {
        const isActive = hover === slice.label;
        const common = {
          className: "rd-slice",
          "data-label": slice.label,
          fill: "none",
          stroke: `url(#rdGrad${i})`,
          strokeWidth: isActive ? HOVER : BASE,
          opacity: hover && !isActive ? 0.5 : 1,
          style: {
            animationDelay: `${i * 0.12}s`,
            cursor: "pointer",
            WebkitTapHighlightColor: "transparent",
          },
        };

        return slice.full ? (
          <circle key={slice.label} cx={cx} cy={cy} r={R} {...common} />
        ) : (
          <path key={slice.label} d={slice.path} {...common} />
        );
      })}

      <text
        x={cx}
        y={cy + 4}
        textAnchor="middle"
        fontSize="30"
        fontWeight="800"
        fill={active ? active.color : "currentColor"}
        pointerEvents="none"
      >
        {active ? active.value : centerValue}
      </text>
      <text
        x={cx}
        y={cy + 24}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill="#94a3b8"
        pointerEvents="none"
      >
        {active ? `${active.label} · ${active.pct}%` : centerLabel}
      </text>
    </svg>
  );
}

// SMOOTH AREA CHART (gradient fill, draw animation; hover on laptop, TAP / DRAG on phone / iPad)
function LineChart({ data }) {
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);

  /* tap outside the chart -> hide tooltip */
  useOutsideTap(svgRef, () => setHover(null));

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

  const W = 640;
  const H = 300;
  const padL = 40;
  const padR = 24;
  const padT = 24;
  const padB = 36;

  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const bottom = padT + chartH;

  const allValues = data.series.flatMap((series) =>
    series.values.map((value) => Number(value) || 0)
  );

  // top of the axis rounded up to a multiple of 4 so ticks are whole numbers
  const maxValue = Math.ceil(Math.max(...allValues, 4) / 4) * 4;

  const xPosition = (index) =>
    padL +
    (data.months.length > 1
      ? (index / (data.months.length - 1)) * chartW
      : chartW / 2);

  const yPosition = (value) =>
    padT + chartH - ((Number(value) || 0) / maxValue) * chartH;

  const yTicks = Array.from({ length: 5 }, (_, index) => (maxValue / 4) * index);

  const smoothPath = (pts) => {
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const mx = (a.x + b.x) / 2;
      d += ` C ${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
    }
    return d;
  };

  const built = data.series.map((series, si) => {
    const pts = data.months.map((_, i) => ({
      x: xPosition(i),
      y: yPosition(series.values[i] ?? 0),
    }));
    const line = smoothPath(pts);
    const area = `${line} L ${pts[pts.length - 1].x} ${bottom} L ${pts[0].x} ${bottom} Z`;
    return { ...series, pts, line, area, id: `rtGrad${si}` };
  });

  /* works for mouse, pen and touch: convert a clientX to the nearest month */
  const monthFromX = (clientX) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return null;
    const x = ((clientX - rect.left) / rect.width) * W;
    const index = Math.round(((x - padL) / chartW) * (data.months.length - 1));
    return Math.max(0, Math.min(data.months.length - 1, index));
  };

  const handlePointer = (event) => {
    const index = data.months.length > 1 ? monthFromX(event.clientX) : 0;
    if (index !== null) setHover(index);
  };

  const handleTouch = (event) => {
    const touch = event.touches?.[0];
    if (!touch) return;
    const index = data.months.length > 1 ? monthFromX(touch.clientX) : 0;
    if (index !== null) setHover(index);
  };

  return (
    <div className="w-full min-w-0">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto"
        style={{
          touchAction: "pan-y",
          cursor: "pointer",
          WebkitTapHighlightColor: "transparent",
        }}
        role="img"
        aria-label="Monthly hiring trends chart"
        onPointerDown={handlePointer}
        onPointerMove={handlePointer}
        onTouchStart={handleTouch}
        onTouchMove={handleTouch}
        onClick={handlePointer}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setHover(null);
        }}
      >
        <style>{`
          @keyframes rtDraw { to { stroke-dashoffset: 0; } }
          @keyframes rtFade { from { opacity: 0; } to { opacity: 1; } }
          .rt-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: rtDraw 1.4s ease 0.1s forwards; }
          .rt-area { animation: rtFade 1s ease 0.5s both; }
          @media (prefers-reduced-motion: reduce) {
            .rt-line { animation: none; stroke-dashoffset: 0; }
            .rt-area { animation: none; }
          }
        `}</style>

        <defs>
          {built.map((s) => (
            <linearGradient key={s.id} id={s.id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color || "#3B82F6"} stopOpacity="0.38" />
              <stop offset="100%" stopColor={s.color || "#3B82F6"} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {/* invisible background so taps anywhere on the chart are detected */}
        <rect x="0" y="0" width={W} height={H} fill="transparent" />

        {/* grid + Y labels */}
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yPosition(tick)}
              x2={W - padR}
              y2={yPosition(tick)}
              stroke="#94a3b8"
              strokeOpacity={tick === 0 ? 0.4 : 0.18}
              strokeDasharray={tick === 0 ? undefined : "4 5"}
            />
            <text
              x={padL - 8}
              y={yPosition(tick) + 4}
              textAnchor="end"
              fontSize="11"
              fill="#9CA3AF"
            >
              {tick}
            </text>
          </g>
        ))}

        {/* X labels */}
        {data.months.map((month, index) => (
          <text
            key={`${month}-${index}`}
            x={xPosition(index)}
            y={H - 10}
            textAnchor="middle"
            fontSize="11"
            fill="#9CA3AF"
          >
            {month}
          </text>
        ))}

        {/* areas then lines */}
        {built.map((s) => (
          <path key={`a-${s.label}`} className="rt-area" d={s.area} fill={`url(#${s.id})`} />
        ))}
        {built.map((s) => (
          <path
            key={`l-${s.label}`}
            className="rt-line"
            d={s.line}
            pathLength="1"
            fill="none"
            stroke={s.color || "#3B82F6"}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* hover / tap line + dots + tooltip */}
        {hover !== null && (
          <g pointerEvents="none">
            <line
              x1={xPosition(hover)}
              x2={xPosition(hover)}
              y1={padT}
              y2={bottom}
              stroke="#94a3b8"
              strokeOpacity="0.6"
              strokeDasharray="3 4"
            />

            {built.map((s) => (
              <circle
                key={`d-${s.label}`}
                cx={s.pts[hover].x}
                cy={s.pts[hover].y}
                r="5"
                fill="#fff"
                stroke={s.color || "#3B82F6"}
                strokeWidth="3"
              />
            ))}

            {(() => {
              const x = xPosition(hover);
              const w = 150;
              const h = 30 + built.length * 19;
              let tx = x + 14;
              if (tx + w > W - 4) tx = x - 14 - w;
              const ty = padT + 4;

              return (
                <g>
                  <rect
                    x={tx}
                    y={ty}
                    width={w}
                    height={h}
                    rx="10"
                    fill="#111827"
                    stroke="#334155"
                  />
                  <text x={tx + 12} y={ty + 20} fontSize="12" fontWeight="700" fill="#fff">
                    {data.months[hover]}
                  </text>
                  {built.map((s, i) => (
                    <g key={`t-${s.label}`}>
                      <circle cx={tx + 15} cy={ty + 36 + i * 19} r="4" fill={s.color || "#3B82F6"} />
                      <text x={tx + 26} y={ty + 40 + i * 19} fontSize="12" fill="#e5e7eb">
                        {s.label} : {s.values[hover] ?? 0}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })()}
          </g>
        )}
      </svg>

      <p className="mt-2 text-[11px] text-gray-400 sm:hidden">
        Tap on the chart to see monthly values
      </p>
    </div>
  );
}

// MAIN REPORTS PAGE
export default function ReportsAnalyticsFull() {
  /* Same hook as the Dashboard + Candidates page */
  const candidatesHook = useCandidates() || {};
  /* Only used for Time to Hire (needs dates from the server) */
  const reportsHook = useCompanyReports() || {};
  const kpis = reportsHook.kpis;

  const [period, setPeriod] = useState("All Time");
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState("selection");
  const [sortDir, setSortDir] = useState("desc");
  const [minRateFilter, setMinRateFilter] = useState(0);
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const filterRef = useRef(null);

  // CLOSE FILTER WHEN CLICKING OUTSIDE
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setFilterDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  /* ---------- Drives count (for "Average Applicants / Drive") ---------- */
  const [driveCount, setDriveCount] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const loadDrives = async () => {
      try {
        const response = await api.get("/v1/company/drives");
        const rows = toArray(response?.data?.data ?? response?.data);
        if (!cancelled) setDriveCount(rows.length);
      } catch (err) {
        console.error("Reports: failed to load drives", err);
      }
    };
    loadDrives();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------- Collect candidates from every page (same as dashboard) ---------- */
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

    const currentPageNo = num(p.page) || num(candidatesHook.currentPage) || 1;
    if (advancedFrom.current >= currentPageNo) return;

    advancedFrom.current = currentPageNo;
    candidatesHook.setCurrentPage(currentPageNo + 1);
  }, [
    candidatesHook.loading,
    candidatesHook.pagination?.page,
    candidatesHook.pagination?.hasNextPage,
  ]);

  const loadingMore =
    Boolean(candidatesHook.pagination?.hasNextPage) &&
    typeof candidatesHook.setCurrentPage === "function";

  const allList = useMemo(() => {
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

  /* ---------- Period filter ---------- */
  const list = useMemo(() => {
    const range = periodRange(period);
    if (!range) return allList;
    return allList.filter((c) => {
      const t = timeOf(c);
      return t >= range[0] && t < range[1];
    });
  }, [allList, period]);

  const ranks = useMemo(() => list.map((c) => rankOfKey(stageKeyOf(c))), [list]);

  /* ---------- FUNNEL (identical rules to dashboard) ---------- */
  const funnelData = useMemo(() => {
    const counts = countFunnel(ranks);

    const pctOf = (part, base) =>
      base > 0 ? Math.min(100, Math.round((part / base) * 100)) : 0;
    const dropOf = (part, base) => (base > 0 ? 100 - pctOf(part, base) : 0);

    return FUNNEL_BARS.map((bar, i) => {
      const count = counts[bar.key];
      if (i === 0) {
        return {
          label: bar.label,
          count,
          pct: count > 0 ? 100 : 0,
          drop: null,
          color: bar.color,
        };
      }
      const base = counts[FUNNEL_BARS[i - 1].key];
      return {
        label: bar.label,
        count,
        pct: pctOf(count, base),
        drop: dropOf(count, base),
        color: bar.color,
      };
    });
  }, [ranks]);

  /* ---------- COLLEGE TABLE (same stage rules per college) ---------- */
  const collegeData = useMemo(() => {
    const groups = {};
    list.forEach((candidate) => {
      const name = String(candidate?.college ?? "").trim() || "Unknown College";
      if (!groups[name]) groups[name] = [];
      groups[name].push(rankOfKey(stageKeyOf(candidate)));
    });

    return Object.entries(groups).map(([college, groupRanks]) => {
      const counts = countFunnel(groupRanks);
      const rate =
        counts.applied > 0
          ? Math.round((counts.selection / counts.applied) * 1000) / 10
          : 0;
      return { college, ...counts, rate };
    });
  }, [list]);

  /* ---------- MONTHLY TRENDS (last 6 months, from candidate dates) ---------- */
  const trendsData = useMemo(() => {
    const now = new Date();
    const buckets = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({
        id: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleString("en-US", { month: "short" }),
        applied: 0,
        screened: 0,
        selection: 0,
      });
    }

    list.forEach((candidate) => {
      const t = timeOf(candidate);
      if (!t) return;
      const d = new Date(t);
      const bucket = buckets.find((b) => b.id === `${d.getFullYear()}-${d.getMonth()}`);
      if (!bucket) return;
      const rank = rankOfKey(stageKeyOf(candidate));
      bucket.applied += 1;
      if (rank >= 2) bucket.screened += 1;
      if (rank >= 5) bucket.selection += 1;
    });

    const anyDated = list.some((c) => timeOf(c) > 0);
    if (!anyDated && reportsHook.trendsData?.months?.length) {
      return reportsHook.trendsData;
    }

    return {
      months: buckets.map((b) => b.label),
      series: [
        { label: "Applied", color: "#6366f1", values: buckets.map((b) => b.applied) },
        { label: "Screened", color: "#8b5cf6", values: buckets.map((b) => b.screened) },
        { label: "Selection", color: "#22c55e", values: buckets.map((b) => b.selection) },
      ],
    };
  }, [list, reportsHook.trendsData]);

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
  }, [search, minRateFilter, sortCol, sortDir, period]);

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

  // LOADING STATE (after all hooks)
  if (candidatesHook.loading && allList.length === 0) {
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

  /* ------------------------------------------------------------------
     REAL NUMBERS - single source of truth = funnelData
     (same numbers as the dashboard funnel)
     ------------------------------------------------------------------ */
  const totalApplied = funnelData.find((i) => i.label === "Applied")?.count || 0;
  const totalSelected = funnelData.find((i) => i.label === "Selection")?.count || 0;

  const selectionRatio =
    totalApplied > 0
      ? Number(((totalSelected / totalApplied) * 100).toFixed(1))
      : 0;

  /* Donut chart: SAME 5 stages + SAME numbers as the funnel above.
     Real data from candidates -> any change in funnelData updates the donut. */
  const pieData = funnelData.map((stage) => ({
    label: stage.label,
    value: stage.count,
    pct: stage.pct,
    color: stage.color,
  }));

  const maxFunnelCount = Math.max(...funnelData.map((i) => Number(i.count) || 0), 1);

  /* Average applicants per drive */
  const avgPerDrive =
    driveCount && driveCount > 0
      ? Math.round((totalApplied / driveCount) * 10) / 10
      : num(kpis?.applicationRate);

  /* Time to hire: only when there are real selections */
  const timeToHireValue =
    totalSelected > 0 && Number(kpis?.timeToHire) > 0
      ? `${kpis.timeToHire} Days`
      : "—";

  const kpiItems = [
    {
      label: "Average Applicants / Drive",
      value: avgPerDrive.toLocaleString("en-IN"),
      description: driveCount ? `Across ${driveCount} drives` : "Average per drive",
      color: "text-gray-500",
    },
    {
      label: "Total Selection",
      value: fmt(totalSelected),
      description: "Successful drive selections",
      color: "text-green-600",
    },
    {
      label: "Selection Ratio",
      value: `${selectionRatio}%`,
      description: "Application to selection",
      color: "text-blue-600",
    },
    {
      label: "Time to Hire",
      value: timeToHireValue,
      description: totalSelected > 0 ? "Average selection cycle" : "No selections yet",
      color: "text-amber-600",
    },
  ];

  /* ---------- EXPORT PDF (BOTH buttons call this one function) ---------- */
  const exportReport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const doc = await buildReportPdf({
        period,
        totalApplied,
        totalSelected,
        selectionRatio,
        kpiItems,
        funnelData,
        collegeRows: filtered,
      });
      doc.save("recruitment-report.pdf");
    } catch (err) {
      console.error("Reports: failed to export PDF", err);
      alert("Failed to export PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const isEmpty = list.length === 0;

  return (
    <div
      className="reports-page w-full min-w-0 max-w-none m-0 p-0 overflow-x-clip bg-slate-50"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap"
        rel="stylesheet"
      />

      <main className="w-full min-w-0 px-4 sm:px-6 lg:px-9 py-5 sm:py-6 space-y-5 sm:space-y-6">
        {/* HERO HEADER */}
        <ReportsHeader
          totalApplied={fmt(totalApplied)}
          totalHired={fmt(totalSelected)}
          selectionRatio={selectionRatio}
        />

        {/* PERIOD + EXPORT */}
        <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:flex lg:justify-end items-center gap-2 sm:gap-3 w-full">
          <PeriodDropdown period={period} setPeriod={setPeriod} />

          <button
            type="button"
            onClick={exportReport}
            disabled={exporting}
            className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg shadow-sm transition-colors whitespace-nowrap"
          >
            <DownloadIcon />
            {exporting ? "Generating PDF..." : "Export Report"}
          </button>
        </div>

        {/* ERROR MESSAGE */}
        {candidatesHook.error && (
          <div
            role="alert"
            className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm"
          >
            {String(candidatesHook.error)}
          </div>
        )}

        {loadingMore && (
          <p className="text-xs font-semibold text-amber-500">
            Loading more candidates... ({allList.length}
            {num(candidatesHook.pagination?.totalItems)
              ? ` of ${num(candidatesHook.pagination.totalItems)}`
              : ""}
            )
          </p>
        )}

        {period !== "All Time" && isEmpty && (
          <p className="text-xs font-semibold text-amber-500">
            No candidates found for {period}. Choose "All Time" to see everything.
          </p>
        )}

        {/* KPI SECTION */}
        <section>
          <div className="mb-4">
            <h2 className="text-sm font-bold text-gray-800">
              Recruitment Overview
            </h2>
            <p className="text-xs text-gray-500 mt-1">Key performance indicators</p>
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

          {!isEmpty ? (
            <>
              {funnelData.map((stage, i) => (
                <FunnelBar key={stage.label} stage={stage} maxCount={maxFunnelCount} index={i} />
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
              <h2 className="text-base font-bold text-gray-900">Hiring Success Rate</h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Overall recruitment distribution
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8 py-6">
              <div className="w-full max-w-[220px] flex justify-center">
                <PieChart data={pieData} centerValue={fmt(totalApplied)} centerLabel="Candidates" />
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
                      {item.value}{" "}
                      <span className="text-xs font-medium text-gray-500">({item.pct}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* MONTHLY HIRING TRENDS */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 lg:p-6 shadow-sm min-w-0">
            <div>
              <h2 className="text-base font-bold text-gray-900">Monthly Hiring Trends</h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Monthly recruitment performance
              </p>
            </div>

            <div className="w-full min-w-0 mt-6">
              <LineChart data={trendsData} />
            </div>

            {trendsData.series.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mt-4">
                {trendsData.series.map((series) => (
                  <div key={series.label} className="flex items-center gap-2 min-w-0">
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
              <div className="no-print grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] xl:flex items-stretch sm:items-center gap-2 sm:gap-3 w-full xl:w-auto">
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

                      {RATE_FILTERS.map((option) => (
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

                {/* EXPORT PDF (same PDF as the "Export Report" button) */}
                <button
                  type="button"
                  onClick={exportReport}
                  disabled={exporting}
                  className="w-full xl:w-auto flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  <DownloadIcon />
                  {exporting ? "Generating PDF..." : "Export PDF"}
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
                          sortCol === column.key ? "text-blue-600" : "text-gray-300"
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
                      key={row.college || index}
                      className="hover:bg-blue-50/40 transition-colors"
                    >
                      <td className="px-5 sm:px-6 py-4 font-semibold text-gray-800 whitespace-nowrap">
                        {row.college || "Unknown College"}
                      </td>
                      <td className="px-4 py-4 text-right text-gray-600">{row.applied ?? 0}</td>
                      <td className="px-4 py-4 text-right text-gray-600">{row.screened ?? 0}</td>
                      <td className="px-4 py-4 text-right text-gray-600">{row.trained ?? 0}</td>
                      <td className="px-4 py-4 text-right text-gray-600">{row.shortlisted ?? 0}</td>
                      <td className="px-4 py-4 text-right font-semibold text-gray-800">
                        {row.selection ?? 0}
                      </td>

                      <td className="px-5 sm:px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-14 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-cyan-500 rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, Number(row.rate) || 0))}%`,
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
                        <p className="text-sm font-medium mt-3">No colleges found</p>
                        <p className="text-xs mt-1">Try changing your search or filter.</p>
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
                    key={row.college || index}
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
                      <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${rate}%` }} />
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-3 border-t border-gray-100 pt-3">
                      {TABLE_COLUMNS.map((item) => (
                        <div key={item.key} className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                            {item.label}
                          </p>
                          <p
                            className={`mt-0.5 text-sm ${
                              item.key === "selection"
                                ? "font-bold text-gray-900"
                                : "font-medium text-gray-700"
                            }`}
                          >
                            {row[item.key] ?? 0}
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
                <p className="text-xs mt-1">Try changing your search or filter.</p>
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
              of <strong className="text-gray-700">{filtered.length}</strong> colleges
            </p>

            <div className="no-print flex items-center gap-1 flex-wrap justify-center">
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
                onClick={() => setPage((previous) => Math.min(totalPages, previous + 1))}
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
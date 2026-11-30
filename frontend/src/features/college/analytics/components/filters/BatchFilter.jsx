import { BATCH_OPTIONS } from "../../constants/analyticsConstants";

const selectCls = (darkMode) =>
  `px-3 py-1.5 text-xs rounded-lg border outline-none transition-colors ${
    darkMode
      ? "bg-[#1F2A3D] border-[#4D4D4D] text-white focus:border-[#00bea3]"
      : "bg-gray-50 border-gray-200 text-[#2D3436] focus:border-[#00bea3]"
  }`;

export const BatchFilter = ({ darkMode, value, onChange }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className={selectCls(darkMode)}>
    {BATCH_OPTIONS.map((b) => (
      <option key={b} value={b} className={darkMode ? "bg-[#0D1119] text-white" : "bg-white text-gray-900"}>
        {b === "All" ? "All Batches" : `Batch ${b}`}
      </option>
    ))}
  </select>
);

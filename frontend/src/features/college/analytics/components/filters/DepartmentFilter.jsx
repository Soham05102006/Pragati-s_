import { DEPARTMENT_OPTIONS } from "../../constants/analyticsConstants";

const selectCls = (darkMode) =>
  `px-3 py-1.5 text-xs rounded-lg border outline-none transition-colors ${
    darkMode
      ? "bg-[#1F2A3D] border-[#26364D] text-white focus:border-[#00bea3]"
      : "bg-gray-50 border-gray-200 text-[#2D3436] focus:border-[#00bea3]"
  }`;

export const DepartmentFilter = ({ darkMode, value, onChange }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className={selectCls(darkMode)}>
    {DEPARTMENT_OPTIONS.map((d) => (
      <option key={d} value={d} className={darkMode ? "bg-[#0D1119] text-white" : "bg-white text-gray-900"}>
        {d === "All" ? "All Departments" : d}
      </option>
    ))}
  </select>
);

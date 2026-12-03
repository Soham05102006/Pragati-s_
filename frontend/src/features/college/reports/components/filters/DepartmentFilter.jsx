import { DEPARTMENTS } from "../../constants/reportsConstants";

export const DepartmentFilter = ({ value, onChange, darkMode }) => {
  const options = ["All", ...DEPARTMENTS.filter(d => d !== "All Departments")];

  return (
    <div className="flex flex-col space-y-1.5 w-full">
      <label className={`text-xs font-semibold uppercase tracking-wider ${darkMode ? 'text-gray-400' : 'text-slate-500'}`}>Department</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full px-3 py-2 text-sm font-medium rounded-xl border transition outline-none cursor-pointer ${darkMode ? 'bg-[#080B12] hover:bg-[#080B12] text-gray-300 border-[#1E3A5F] focus:border-[#005BFF] focus:ring-4 focus:ring-[#005BFF]/10' : 'bg-slate-50 hover:bg-slate-100/60 focus:bg-white text-slate-800 border-slate-200 focus:border-primary focus:ring-4 focus:ring-[#005BFF]/10'}`}
      >
        {options.map((dept) => (
          <option key={dept} value={dept}>
            {dept === "All" ? "All Departments" : dept}
          </option>
        ))}
      </select>
    </div>
  );
};

export default DepartmentFilter;

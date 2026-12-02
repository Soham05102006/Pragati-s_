import { useEffect, useState } from "react";
import { getDepartments } from "../../services/companyJobPostingService";

const DepartmentFilter = ({
  value = "",
  onChange,
  darkMode,
}) => {
  const [departments, setDepartments] = useState([]);

  useEffect(() => {
    let active = true;
    getDepartments()
      .then((items) => {
        if (active) setDepartments(items);
      })
      .catch((error) => {
        console.error("Unable to load department filters:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full rounded-lg p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
        darkMode
          ? 'bg-[#0b1220] border-slate-800 text-white'
          : 'border border-slate-300 focus:border-blue-500 focus:ring-blue-200'
      }`}
    >
      <option value="" className={darkMode ? 'bg-[#151d30] text-white' : 'bg-white text-gray-900'}>
        Department
      </option>

      {departments.map((department) => (
        <option
          key={department.id}
          value={department.name}
          className={darkMode ? 'bg-[#151d30] text-white' : 'bg-white text-gray-900'}
        >
          {department.name}
        </option>
      ))}
    </select>
  );
};

export default DepartmentFilter;


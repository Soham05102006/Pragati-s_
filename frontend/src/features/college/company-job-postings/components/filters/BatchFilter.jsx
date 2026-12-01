import { BATCHES } from "../../constants/companyJobPostingConstants";

const BatchFilter = ({
  value = "",
  onChange,
  darkMode,
}) => {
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
        Batch
      </option>

      {BATCHES.map((batch) => (
        <option
          key={batch}
          value={batch}
          className={darkMode ? 'bg-[#151d30] text-white' : 'bg-white text-gray-900'}
        >
          {batch}
        </option>
      ))}
    </select>
  );
};

export default BatchFilter;


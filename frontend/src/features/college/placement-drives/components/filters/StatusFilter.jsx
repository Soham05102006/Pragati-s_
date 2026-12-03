import { DRIVE_STATUS } from "../../constants/placementDriveConstants";

const StatusFilter = ({
  selectedStatus,
  setSelectedStatus,
  darkMode,
}) => {
  return (
    <div className="w-full md:w-52">
      <select
        value={selectedStatus}
        onChange={(e) => setSelectedStatus(e.target.value)}
        className={`w-full rounded-lg border px-4 py-2 text-sm shadow-sm outline-none transition focus:ring-2 ${
          darkMode
            ? 'border-[#1E3A5F] bg-[#080B12] text-white focus:border-[#005BFF] focus:ring-[#005BFF]/20'
            : 'border-gray-300 bg-white text-gray-700 focus:border-[#005BFF] focus:ring-[#005BFF]/20'
        }`}
      >
        <option value="" className={darkMode ? 'bg-[#111827] text-white' : 'bg-white text-gray-900'}>All Status</option>

        {DRIVE_STATUS.map((status) => (
          <option
            key={status}
            value={status}
            className={darkMode ? 'bg-[#111827] text-white' : 'bg-white text-gray-900'}
          >
            {status}
          </option>
        ))}
      </select>
    </div>
  );
};

export default StatusFilter;
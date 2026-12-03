export const DateRangeFilter = ({ startDate, endDate, onStartChange, onEndChange, error, darkMode }) => {
  return (
    <div className="flex flex-col gap-3">
      <div className="relative w-full">
        <input
          type="date"
          value={startDate}
          onChange={(e) => onStartChange(e.target.value)}
          className={`w-full px-3 py-2 text-sm font-medium rounded-xl border transition outline-none ${darkMode ? 'bg-[#080B12] hover:bg-[#080B12] text-gray-300 border-[#1E3A5F] focus:border-[#005BFF] focus:ring-4 focus:ring-[#005BFF]/10' : 'bg-slate-50 hover:bg-slate-100/60 focus:bg-white text-slate-800 border-slate-200 focus:border-primary focus:ring-4 focus:ring-[#005BFF]/10'}`}
        />
        <span className={`absolute -top-2 left-3 px-1 text-[9px] font-bold rounded ${darkMode ? 'text-gray-500 bg-[#111827] border border-[#1E3A5F]' : 'text-slate-400 bg-white border border-slate-100'}`}>
          FROM
        </span>
      </div>

      <div className="relative w-full">
        <input
          type="date"
          value={endDate}
          onChange={(e) => onEndChange(e.target.value)}
          className={`w-full px-3 py-2 text-sm font-medium rounded-xl border transition outline-none ${darkMode ? 'bg-[#080B12] hover:bg-[#080B12] text-gray-300 border-[#1E3A5F] focus:border-[#005BFF] focus:ring-4 focus:ring-[#005BFF]/10' : 'bg-slate-50 hover:bg-slate-100/60 focus:bg-white text-slate-800 border-slate-200 focus:border-primary focus:ring-4 focus:ring-[#005BFF]/10'}`}
        />
        <span className={`absolute -top-2 left-3 px-1 text-[9px] font-bold rounded ${darkMode ? 'text-gray-500 bg-[#111827] border border-[#1E3A5F]' : 'text-slate-400 bg-white border border-slate-100'}`}>
          TO
        </span>
      </div>
    </div>
  );
};

export default DateRangeFilter;

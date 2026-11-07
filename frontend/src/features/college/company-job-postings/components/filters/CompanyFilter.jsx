const CompanyFilter = ({
  companies = [],
  selectedCompany = "",
  onChange,
  darkMode,
}) => {
  return (
    <select
      value={selectedCompany}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full rounded-lg p-3 outline-none focus:ring-2 focus:ring-[#ff6d34] ${
        darkMode
          ? 'bg-[#1A1A1A] border-[#3D3D3D] text-white'
          : 'border border-slate-300 focus:border-blue-500 focus:ring-blue-200'
      }`}
    >
      <option value="" className={darkMode ? 'bg-[#2D2D2D] text-white' : 'bg-white text-gray-900'}>
        All Companies
      </option>

      {companies.map((company, index) => {
        const name = typeof company === "string" ? company : (company?.name || company?.company || "");
        const id = company?.id ?? (name || index);
        if (!name) return null;
        return (
          <option
            key={id}
            value={name}
            className={darkMode ? 'bg-[#2D2D2D] text-white' : 'bg-white text-gray-900'}
          >
            {name}
          </option>
        );
      })}
    </select>
  );
};

export default CompanyFilter;
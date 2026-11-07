const CompanyFilter = ({
    companies = [],
    selectedCompany,
    setSelectedCompany,
    darkMode,
  }) => {
    return (
      <div className="w-full md:w-60">
        <select
          value={selectedCompany}
          onChange={(e) => setSelectedCompany(e.target.value)}
          className={`w-full rounded-lg border px-4 py-2 text-sm shadow-sm outline-none transition focus:ring-2 ${
            darkMode
              ? 'border-[#3D3D3D] bg-[#1A1A1A] text-white focus:border-[#ff6d34] focus:ring-[#ff6d34]/20'
              : 'border-gray-300 bg-white text-gray-700 focus:border-[#ff7a00] focus:ring-[#ff7a00]/20'
          }`}
        >
          <option value="" className={darkMode ? 'bg-[#2D2D2D] text-white' : 'bg-white text-gray-900'}>
            All Companies
          </option>
  
          {companies.map((company, index) => {
            const name = typeof company === 'string' ? company : (company?.name || company?.company || '');
            const key = company?.id ?? (name || index);
            if (!name) return null;
            return (
              <option
                key={key}
                value={name}
                className={darkMode ? 'bg-[#2D2D2D] text-white' : 'bg-white text-gray-900'}
              >
                {name}
              </option>
            );
          })}
        </select>
      </div>
    );
  };
  
  export default CompanyFilter;
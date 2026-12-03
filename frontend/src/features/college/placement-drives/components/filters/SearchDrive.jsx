const SearchDrive = ({
    searchTerm,
    setSearchTerm,
    darkMode,
  }) => {
    return (
      <div className="w-full md:w-80">
        <input
          type="text"
          placeholder="Search by company or role..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={`w-full rounded-lg border px-4 py-2 text-sm shadow-sm outline-none transition focus:ring-2 ${
            darkMode
              ? 'border-[#1E3A5F] bg-[#080B12] text-white placeholder-gray-500 focus:border-[#005BFF] focus:ring-[#005BFF]/20'
              : 'border-gray-300 bg-white text-gray-700 focus:border-[#005BFF] focus:ring-[#005BFF]/20'
          }`}
        />
      </div>
    );
  };
  
  export default SearchDrive;
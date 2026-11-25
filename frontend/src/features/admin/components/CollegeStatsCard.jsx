function CollegeStatsCard({ title, value, darkMode = false }) {
    return (
        <div className={`rounded-2xl border shadow-sm p-5 transition-all duration-200 ${
            darkMode ? "bg-[#242424] border-[#383838] text-white" : "bg-white border-gray-100 text-gray-900"
        }`}>
            <p className={`text-xs uppercase tracking-wider font-semibold mb-2 ${
                darkMode ? "text-gray-400" : "text-gray-500"
            }`}>
                {title}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold">{value}</h2>
        </div>
    );
}

export default CollegeStatsCard;

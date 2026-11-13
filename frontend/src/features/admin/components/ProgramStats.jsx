import { BookOpen, CheckCircle, TrendingUp } from "lucide-react";

const ProgramStats = ({
    totalPrograms = 0,
    activePrograms = 0,
    avgCompletion = "0%",
    darkMode = false,
}) => {
    const stats = [
        {
            id: 1,
            label: "Total Programs",
            value: totalPrograms,
            icon: BookOpen,
        },
        {
            id: 2,
            label: "Active Cohorts",
            value: activePrograms,
            icon: CheckCircle,
        },
        {
            id: 3,
            label: "Average Completion",
            value: typeof avgCompletion === 'number' ? `${avgCompletion}%` : avgCompletion,
            icon: TrendingUp,
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {stats.map((stat) => (
                <div
                    key={stat.id}
                    className={`
                        ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"}
                        border
                        rounded-2xl
                        p-5
                        shadow-sm
                        transition-all
                        duration-200
                    `}
                >
                    <div className="flex items-center justify-between mb-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            darkMode ? "bg-orange-500/10 text-orange-400 border border-orange-500/20" : "bg-orange-50 text-orange-600 border border-orange-100"
                        }`}>
                            <stat.icon size={20} />
                        </div>
                    </div>

                    <h3 className={`text-2xl sm:text-3xl font-bold mb-1 ${darkMode ? "text-white" : "text-gray-900"}`}>
                        {stat.value}
                    </h3>

                    <p className={`text-xs font-medium uppercase tracking-wider ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                        {stat.label}
                    </p>
                </div>
            ))}
        </div>
    );
};

export default ProgramStats;

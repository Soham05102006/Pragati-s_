import React from "react";
import CountUp from "../../../components/common/CountUpNumber";
import { Rocket, UserRound, GraduationCap, Building, TrendingUp, CheckCircle2 } from "lucide-react";

const AdminStatsRow = ({ stats, darkMode = false }) => {
  const cards = [
    {
      id: 1,
      title: "Active Drives",
      value: stats?.activeDrives ?? stats?.totalDrives ?? 0,
      icon: Rocket,
      badgeText: "Campus Recruitment",
      subtitle: "Enterprise hiring campaigns",
    },
    {
      id: 2,
      title: "Total Candidates",
      value: stats?.totalStudents || 0,
      icon: UserRound,
      badgeText: "Talent Directory",
      subtitle: "Registered student pool",
    },
    {
      id: 3,
      title: "Partner Companies",
      value: stats?.totalCompanies || 0,
      icon: Building,
      badgeText: "Hiring Partners",
      subtitle: "Actively hiring corporations",
    },
    {
      id: 4,
      title: "Associated Colleges",
      value: stats?.totalColleges || 0,
      icon: GraduationCap,
      badgeText: "Campus Partners",
      subtitle: "Accredited institutions",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
      {cards.map((card) => {
        const Icon = card.icon;
        const numVal = typeof card.value === "number" ? card.value : parseInt(card.value) || 0;

        return (
          <div
            key={card.id}
            className={`rounded-2xl border p-5 sm:p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg flex flex-col justify-between ${
              darkMode
                ? "bg-[#242424] border-[#383838] shadow-black/20"
                : "bg-white border-gray-100 shadow-sm"
            }`}
          >
            <div className="flex justify-between items-start">
              <div>
                <p className={`text-xs font-bold tracking-wider uppercase ${
                  darkMode ? "text-gray-400" : "text-gray-500"
                }`}>
                  {card.title}
                </p>
                <h3
                  className={`text-3xl sm:text-4xl font-extrabold mt-2 tracking-tight ${
                    darkMode ? "text-white" : "text-[#2D3436]"
                  }`}
                >
                  <CountUp
                    end={numVal}
                    duration={1.4}
                    separator=","
                    preserveValue
                  />
                </h3>
              </div>

              <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20 shadow-sm">
                <Icon className="w-6 h-6" />
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2 pt-3 border-t border-[#383838]/30">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20">
                <TrendingUp className="w-3 h-3" />
                {card.badgeText}
              </span>
              <span className={`text-xs font-medium truncate ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}>
                {card.subtitle}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default AdminStatsRow;

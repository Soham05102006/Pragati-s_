import {
  Users,
  Briefcase,
  Building2,
  Award,
  GraduationCap,
  Layers,
  ClipboardList,
  Percent,
  UserCheck,
} from "lucide-react";

import StatsCard from "./StatsCard";

const iconMap = {
  "Total Students": {
    icon: Users,
    iconBg: "bg-gradient-to-br from-orange-50 to-orange-100 text-[#ff6d34] border border-orange-100",
  },
  "Placements": {
    icon: Award,
    iconBg: "bg-gradient-to-br from-teal-50 to-teal-100 text-[#00bea3] border border-teal-100",
  },
  "Placement Rate": {
    icon: Percent,
    iconBg: "bg-gradient-to-br from-teal-50 to-teal-100 text-[#00bea3] border border-teal-100",
  },
  "Departments": {
    icon: Layers,
    iconBg: "bg-gradient-to-br from-teal-50 to-teal-100 text-[#00bea3] border border-teal-100",
  },
  "Active Drives": {
    icon: Briefcase,
    iconBg: "bg-gradient-to-br from-teal-50 to-teal-100 text-[#00bea3] border border-teal-100",
  },
  "Companies": {
    icon: Building2,
    iconBg: "bg-gradient-to-br from-orange-50 to-orange-100 text-[#ff6d34] border border-orange-100",
  },
  "Job Postings": {
    icon: ClipboardList,
    iconBg: "bg-gradient-to-br from-orange-50 to-orange-100 text-[#ff6d34] border border-orange-100",
  },
  "Nominations": {
    icon: GraduationCap,
    iconBg: "bg-gradient-to-br from-orange-50 to-orange-100 text-[#ff6d34] border border-orange-100",
  },
  "Shortlisted": {
    icon: UserCheck,
    iconBg: "bg-gradient-to-br from-teal-50 to-teal-100 text-[#00bea3] border border-teal-100",
  },
};

const StatsGrid = ({ darkMode, stats = [] }) => {
  if (!stats.length) {
    return (
      <div className={`rounded-xl border p-6 text-sm ${
        darkMode
          ? "border-blue-300/15 bg-white/[0.04] text-gray-400"
          : "border-blue-200 bg-white text-gray-500"
      }`}>
        No dashboard metrics are available for this account.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => {
        const config = iconMap[stat.title] || {
          icon: Users,
          iconBg: "bg-gradient-to-br from-blue-50 to-blue-100 text-blue-600 border border-blue-100",
        };

        return (
          <StatsCard
            key={stat.id || stat.title}
            darkMode={darkMode}
            title={stat.title}
            value={stat.value}
            change={stat.change}
            trend={stat.trend}
            icon={config.icon}
            iconBg={config.iconBg}
          />
        );
      })}
    </div>
  );
};

export default StatsGrid;

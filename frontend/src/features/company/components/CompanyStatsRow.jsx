import { Briefcase, Users, Calendar, FileText, TrendingUp } from 'lucide-react';

const CompanyStatsRow = ({ stats }) => {
  const cards = [
    {
      icon: Briefcase,
      value: stats?.activeDrives || 0,
      label: 'Active Drives',
      trend: stats?.activeDrivesTrend,
      iconBgColor: '#3BC4D8',
    },
    {
      icon: Users,
      value: stats?.applications || 0,
      label: 'Candidates',
      trend: stats?.applicationsTrend,
      iconBgColor: '#7467F0',
    },
    {
      icon: Calendar,
      value: stats?.interviews || 0,
      label: 'Interviews',
      trend: stats?.interviewsTrend,
      iconBgColor: '#F59E0B',
    },
    {
      icon: FileText,
      value: stats?.offers || 0,
      label: 'Offers',
      trend: stats?.offersTrend,
      iconBgColor: '#8B5CF6',
    },
  ];

  return (
    <div className="stats-grid">
      {cards.map((card, index) => {
        const Icon = card.icon;
        // Only render a trend badge when the backend actually supplies a trend value.
        // No fabricated/static numbers — see Issue #10.
        const hasTrend = card.trend !== undefined && card.trend !== null;
        const isPositive = hasTrend && !String(card.trend).trim().startsWith('-');

        return (
          <div
            key={index}
            className="h-[190px] bg-white dark:bg-[#111827] rounded-[16px] border border-[#E5E7EB] dark:border-gray-800 shadow-sm p-6 hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div className="flex items-start justify-between">
              <div
                className="w-14 h-14 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: card.iconBgColor }}
              >
                <Icon className="w-6 h-6 text-white" />
              </div>
              {hasTrend && (
                <div
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium"
                  style={
                    isPositive
                      ? { backgroundColor: '#ECFDF3', color: '#16A34A' }
                      : { backgroundColor: '#FEF2F2', color: '#DC2626' }
                  }
                >
                  <TrendingUp size={12} className={isPositive ? '' : 'rotate-180'} />
                  {card.trend}
                </div>
              )}
            </div>
            <div>
              <div className="text-5xl font-bold text-gray-900 dark:text-white">{card.value}</div>
              <div className="text-base font-medium text-gray-600 dark:text-gray-400 mt-2">{card.label}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default CompanyStatsRow;
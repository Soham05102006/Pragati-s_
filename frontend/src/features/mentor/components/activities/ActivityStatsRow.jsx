import { BarChart3, ClipboardList, Edit3 } from 'lucide-react';
import StatsCard from '../../../../components/cards/StatsCard';

const ActivityStatsRow = ({ stats }) => {
  if (!stats) return null;

  const statItems = [
    { title: 'Total Activities', value: stats.total, change: '', icon: <BarChart3 className="w-5 h-5" />, iconColorClass: 'bg-purple-100 text-purple-600' },
    { title: 'Published', value: stats.published, change: '', icon: <ClipboardList className="w-5 h-5" />, iconColorClass: 'bg-indigo-100 text-indigo-600' },
    { title: 'Drafts', value: stats.drafts, change: '', icon: <Edit3 className="w-5 h-5" />, iconColorClass: 'bg-pink-100 text-pink-600' },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {statItems.map((item, index) => (
        <StatsCard 
          key={index} 
          title={item.title} 
          value={item.value} 
          change={item.change} 
          icon={item.icon}
          iconColorClass={item.iconColorClass}
        />
      ))}
    </div>
  );
};

export default ActivityStatsRow;

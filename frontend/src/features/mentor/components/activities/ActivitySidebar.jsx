import { useNavigate } from 'react-router-dom';
import { BookOpen, CheckSquare, Code, FileText } from 'lucide-react';
import { useActivityContext } from '../../context/activityContext';

const ACTIVITY_STATUS = [
  { key: 'published', label: 'Published', color: 'bg-indigo-500' },
  { key: 'draft', label: 'Drafts', color: 'bg-gray-400' },
];

const ActivitySidebar = () => {
  const navigate = useNavigate();
  const { activities = [], loading, error } = useActivityContext();

  const handleCreateActivity = (type) => {
    navigate('/mentor/activities/create', { state: { type } });
  };
  const countForStatus = (status) => activities.filter((activity) => activity.status === status).length;

  return (
    <div className="space-y-6">
      <div className="p-5 bg-white rounded-lg shadow-sm border border-gray-100 non-printable">
        <h3 className="font-semibold text-gray-800">Create Activity</h3>
        <p className="text-sm text-gray-500 mb-4">Select activity type to get started</p>
        <div className="grid grid-cols-3 gap-3">
          <button onClick={() => handleCreateActivity('assignment')} className="flex flex-col items-center justify-center p-3 text-center border border-gray-200 rounded-lg hover:bg-indigo-50 hover:border-indigo-200 transition-colors">
            <FileText className="w-6 h-6 mb-2 text-purple-500" /><span className="text-xs font-medium text-gray-700">Assignment</span>
          </button>
          <button onClick={() => handleCreateActivity('quiz')} className="flex flex-col items-center justify-center p-3 text-center border border-gray-200 rounded-lg hover:bg-indigo-50 hover:border-indigo-200 transition-colors">
            <CheckSquare className="w-6 h-6 mb-2 text-green-500" /><span className="text-xs font-medium text-gray-700">Quiz</span>
          </button>
          <button onClick={() => handleCreateActivity('coding')} className="flex flex-col items-center justify-center p-3 text-center border border-gray-200 rounded-lg hover:bg-indigo-50 hover:border-indigo-200 transition-colors">
            <Code className="w-6 h-6 mb-2 text-blue-500" /><span className="text-xs font-medium text-gray-700">Practice Task</span>
          </button>
          <button onClick={() => handleCreateActivity('case_study')} className="flex flex-col items-center justify-center p-3 text-center border border-gray-200 rounded-lg hover:bg-indigo-50 hover:border-indigo-200 transition-colors">
            <BookOpen className="w-6 h-6 mb-2 text-indigo-500" /><span className="text-xs font-medium text-gray-700">Case Study</span>
          </button>
        </div>
      </div>

      <div className="p-5 bg-white rounded-lg shadow-sm border border-gray-100">
        <h3 className="font-semibold text-gray-800 mb-4">Activity Overview</h3>
        {loading ? <p className="text-sm text-gray-500">Loading activity counts...</p> : error ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : (
          <div className="space-y-3">
            <p className="text-2xl font-bold text-gray-800">{activities.length} <span className="text-sm font-normal text-gray-500">total activities</span></p>
            {ACTIVITY_STATUS.map(({ key, label, color }) => {
              const count = countForStatus(key);
              const percentage = activities.length ? Math.round((count / activities.length) * 100) : 0;
              return (
                <div key={key}>
                  <div className="flex justify-between text-xs text-gray-600"><span>{label} ({count})</span><span>{percentage}%</span></div>
                  <div className="mt-1 h-2 rounded bg-gray-100"><div className={`h-2 rounded ${color}`} style={{ width: `${percentage}%` }} /></div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivitySidebar;

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, HelpCircle, BookOpen, Code, File, BarChart2 } from 'lucide-react';

const ICONS = {
  assignment: { icon: FileText, color: 'bg-red-100 text-red-600' },
  quiz: { icon: HelpCircle, color: 'bg-green-100 text-green-600' },
  case_study: { icon: BookOpen, color: 'bg-purple-100 text-purple-600' },
  coding: { icon: Code, color: 'bg-blue-100 text-blue-600' },
};

const STATUS_STYLES = {
    pending: 'bg-yellow-100 text-yellow-800',
    completed: 'bg-green-100 text-green-800',
    'in_progress': 'bg-blue-100 text-blue-800',
    draft: 'bg-gray-100 text-gray-800',
    published: 'bg-indigo-100 text-indigo-800',
};

const formatDate = (dateString) => {
    if (!dateString) return 'No Deadline';
    return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
};


const ActivityCard = ({ activity, removeActivity }) => {
  const navigate = useNavigate();
  const { icon: Icon, color } = ICONS[activity.type] || { icon: File, color: 'bg-gray-100 text-gray-600' };
  const statusStyle = STATUS_STYLES[activity.status] || STATUS_STYLES.draft;

  return (
    <div className="p-4 bg-white border border-gray-200 rounded-lg shadow-sm">
      <div className="flex items-start gap-4">
        <div className={`flex items-center justify-center w-10 h-10 rounded-full ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <div className="flex flex-wrap items-center justify-between">
            <h3 className="font-semibold text-gray-800">{activity.title}</h3>
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusStyle}`}>
              {activity.status === 'published' ? 'pending' : activity.status}
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Due: {formatDate(activity.dueAt)}
          </p>
          <div className="flex items-center justify-between mt-4">
            <div className="flex items-center">
               <p className="text-sm text-gray-600">Assigned to {activity.assignedCount} mentees</p>
            </div>
            <div className="flex gap-2">
              {activity.status === 'completed' && (
                <button onClick={removeActivity} className="px-3 py-1 text-sm font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50">
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  navigate(`/mentor/analytics?assessmentId=${encodeURIComponent(activity.id)}&context=assessment`, {
                    state: {
                      contextType: "assessment",
                      assessmentId: activity.id,
                      activityId: activity.id,
                      assessmentTitle: activity.title,
                      activityTitle: activity.title,
                    },
                  })
                }
                className="px-3 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition cursor-pointer"
              >
                Analytics
              </button>
              <button className="px-3 py-1 text-sm font-medium text-indigo-600 bg-indigo-100 rounded-md hover:bg-indigo-200">
                View Submissions
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActivityCard;

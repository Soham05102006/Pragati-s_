import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, HelpCircle, BookOpen, Code, File, BriefcaseBusiness, CalendarDays } from 'lucide-react';
import { getActivityAttempts } from '../../services/activityService';

const ICONS = {
  assignment: { icon: FileText, color: 'bg-red-100 text-red-600' },
  quiz: { icon: HelpCircle, color: 'bg-green-100 text-green-600' },
  case_study: { icon: BookOpen, color: 'bg-purple-100 text-purple-600' },
  coding: { icon: Code, color: 'bg-blue-100 text-blue-600' },
  session: { icon: CalendarDays, color: 'bg-amber-100 text-amber-600' },
  career: { icon: BriefcaseBusiness, color: 'bg-cyan-100 text-cyan-600' },
  resource: { icon: File, color: 'bg-slate-100 text-slate-600' },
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


const ActivityCard = ({ activity, removeActivity, onPublish }) => {
  const navigate = useNavigate();
  const [attempts, setAttempts] = useState([]);
  const [showAttempts, setShowAttempts] = useState(false);
  const [attemptsLoading, setAttemptsLoading] = useState(false);
  const [attemptsError, setAttemptsError] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const { icon: Icon, color } = ICONS[activity.type] || { icon: File, color: 'bg-gray-100 text-gray-600' };
  const statusStyle = STATUS_STYLES[activity.status] || STATUS_STYLES.draft;
  const loadAttempts = async () => {
    setShowAttempts(true);
    setAttemptsLoading(true);
    setAttemptsError('');
    try {
      setAttempts(await getActivityAttempts(activity.id));
    } catch (error) {
      setAttemptsError(error.response?.data?.message || error.message || 'Unable to load attempts.');
    } finally {
      setAttemptsLoading(false);
    }
  };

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
              {activity.status}
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Due: {formatDate(activity.dueAt)}
          </p>
          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-gray-600">Assigned to {activity.assignTo === 'all' ? 'All Mentees' : activity.assignTo || '—'}</p>
            <div className="flex flex-wrap gap-2">
              {activity.isOwner && activity.status === 'draft' && onPublish && (
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={async () => {
                    setIsPublishing(true);
                    try {
                      await onPublish();
                    } finally {
                      setIsPublishing(false);
                    }
                  }}
                  className="px-3 py-1 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isPublishing ? 'Publishing...' : 'Publish'}
                </button>
              )}
              {activity.isOwner && (
                <button
                  type="button"
                  onClick={() => navigate(`/mentor/activities/${activity.id}/edit`)}
                  className="px-3 py-1 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Edit
                </button>
              )}
              {activity.isOwner && (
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
              {['quiz', 'coding'].includes(activity.type) && (
                <button type="button" onClick={loadAttempts} className="px-3 py-1 text-sm font-medium text-indigo-600 bg-indigo-100 rounded-md hover:bg-indigo-200">
                  View Attempts
                </button>
              )}
            </div>
            {showAttempts && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation" onClick={() => setShowAttempts(false)}>
                <section role="dialog" aria-modal="true" aria-labelledby={`attempts-title-${activity.id}`} className="w-full max-w-2xl max-h-[80vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 id={`attempts-title-${activity.id}`} className="text-lg font-semibold text-gray-900">Attempts: {activity.title}</h2>
                      <p className="text-sm text-gray-500">Database records for this assessment.</p>
                    </div>
                    <button type="button" onClick={() => setShowAttempts(false)} className="text-sm text-gray-600 hover:text-gray-900">Close</button>
                  </div>
                  {attemptsLoading ? <p className="py-6 text-sm text-gray-600">Loading attempts...</p> : attemptsError ? (
                    <p role="alert" className="py-6 text-sm text-red-600">{attemptsError}</p>
                  ) : attempts.length === 0 ? (
                    <p className="py-6 text-sm text-gray-600">No assessment attempts have been recorded.</p>
                  ) : (
                    <div className="mt-4 divide-y">
                      {attempts.map((attempt) => (
                        <div key={attempt.id} className="grid grid-cols-1 gap-1 py-3 text-sm sm:grid-cols-4">
                          <span className="font-medium text-gray-800">{attempt.student_name}<span className="block font-normal text-gray-500">{attempt.student_email}</span></span>
                          <span className="text-gray-600">Attempt {attempt.attempt_number}</span>
                          <span className="capitalize text-gray-600">{attempt.status.replaceAll('_', ' ')}</span>
                          <span className="text-gray-600">{attempt.percentage === null ? 'Score pending' : `${attempt.percentage}%`}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActivityCard;

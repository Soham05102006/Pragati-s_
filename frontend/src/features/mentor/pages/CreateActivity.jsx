import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useActivityContext } from '../context/activityContext';
import { getActivityById } from '../services/activityService';
import ActivityTypePicker from '../components/activities/ActivityTypePicker';
import QuizConfigFields from '../components/activities/QuizConfigFields';
import CodingConfigFields from '../components/activities/CodingConfigFields';
import RubricBuilder from '../components/activities/RubricBuilder';
import LoadingOverlay from '../../../components/common/LoadingOverlay';
import { menteeManagementService } from '../services/menteeManagementService';

const toDateInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().split('T')[0];
};

const normalizeActivityType = (type) => (type === 'practice_task' ? 'coding' : type);

const buildInitialFormData = (activity) => ({
  title: activity?.title || '',
  description: activity?.description || '',
  tags: Array.isArray(activity?.tags) ? activity.tags : [],
  assignTo: activity?.assignTo || 'all',
  assignDate: toDateInput(activity?.assignDate),
  dueDate: toDateInput(activity?.dueAt),
  instructions: activity?.instructions || '',
  enableDiscussion: activity?.enableDiscussion ?? true,
  allowFileSubmissions: activity?.allowFileSubmissions ?? true,
  addToCalendar: activity?.addToCalendar ?? false,
  maxScore: activity?.maxScore ?? 100,
  configuration: {
    quiz: {
      timeLimit: activity?.configuration?.quiz?.timeLimit ?? 30,
      maxAttempts: activity?.configuration?.quiz?.maxAttempts ?? 1,
      randomizeOrder: activity?.configuration?.quiz?.randomizeOrder ?? true,
    },
    coding: {
      allowedLanguages: activity?.configuration?.coding?.allowedLanguages || [],
      testCases: activity?.configuration?.coding?.testCases || [],
    },
    rubric: Array.isArray(activity?.configuration?.rubric) ? activity.configuration.rubric : [],
  },
});

const ActivityForm = ({ activityId, initialActivity, defaultType }) => {
  const navigate = useNavigate();
  const isEditMode = Boolean(activityId);
  const { addActivity, updateActivity } = useActivityContext();
  const [activityType, setActivityType] = useState(
    normalizeActivityType(initialActivity?.type || defaultType || 'assignment'),
  );
  const [formData, setFormData] = useState(() => buildInitialFormData(initialActivity));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [assignTargets, setAssignTargets] = useState([]);

  useEffect(() => {
    let active = true;
    menteeManagementService.getMentees()
      .then((data) => {
        if (!active) return;
        const students = Array.isArray(data?.students) ? data.students : [];
        const batches = [...new Set(students.map((s) => String(s.batch || '').trim()).filter(Boolean))].sort();
        setAssignTargets(batches);
      })
      .catch(() => { if (active) setAssignTargets([]); });
    return () => { active = false; };
  }, []);

  const editingStatus = initialActivity?.status || 'draft';
  const initialAssignDate = toDateInput(initialActivity?.assignDate);
  const initialDueDate = toDateInput(initialActivity?.dueAt);
  const todayStr = new Date().toISOString().split('T')[0];

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleTypeSelect = (type) => {
    setActivityType(normalizeActivityType(type));
  };

  const updateConfiguration = (section, value) => {
    setFormData((previous) => ({
      ...previous,
      configuration: { ...previous.configuration, [section]: value },
    }));
  };

  const handleSubmit = async (e, status = 'pending') => {
    e.preventDefault();
    if (!formData.title || formData.title.trim().length < 3) {
      toast.error('Title must be at least 3 characters.');
      return;
    }
    if (status !== 'draft' && !formData.dueDate) {
      toast.error('Due date is required.');
      return;
    }

    // Validate newly selected dates are not in the past
    const due = formData.dueDate ? new Date(formData.dueDate) : null;
    if (
      due &&
      (!isEditMode || formData.dueDate !== initialDueDate) &&
      due.setHours(0, 0, 0, 0) < new Date(todayStr).setHours(0, 0, 0, 0)
    ) {
      toast.error('Due date cannot be in the past.');
      return;
    }
    if (!Number.isInteger(Number(formData.maxScore)) || Number(formData.maxScore) < 1 || Number(formData.maxScore) > 100) {
      toast.error('Max score must be between 1 and 100.');
      return;
    }
    if (formData.assignDate && (!isEditMode || formData.assignDate !== initialAssignDate)) {
      const assign = new Date(formData.assignDate);
      if (assign.setHours(0, 0, 0, 0) < new Date(todayStr).setHours(0, 0, 0, 0)) {
        toast.error('Assign date cannot be in the past.');
        return;
      }
    }
    if (activityType === 'quiz' && (
      !Number.isInteger(Number(formData.configuration.quiz.timeLimit))
      || Number(formData.configuration.quiz.timeLimit) < 1
      || !Number.isInteger(Number(formData.configuration.quiz.maxAttempts))
      || Number(formData.configuration.quiz.maxAttempts) < 1
    )) {
      toast.error('Quiz time limit and maximum attempts must be positive.');
      return;
    }
    if (activityType === 'coding' && formData.configuration.coding.allowedLanguages.length === 0) {
      toast.error('Select at least one allowed coding language.');
      return;
    }
    if (activityType === 'coding' && formData.configuration.coding.testCases.some((testCase) => !testCase.input.trim() || !testCase.expectedOutput.trim())) {
      toast.error('Complete or remove each coding test case.');
      return;
    }
    if (['assignment', 'case_study', 'career'].includes(activityType) && formData.configuration.rubric.length > 0) {
      const totalWeight = formData.configuration.rubric.reduce((sum, item) => sum + Number(item.weight || 0), 0);
      if (formData.configuration.rubric.some((item) => !item.name.trim()) || totalWeight !== 100) {
        toast.error('Complete each rubric criterion and make the total weight 100%.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        tags: (formData.tags || []).map((t) => String(t).trim()).filter(Boolean),
        type: activityType,
        status,
        configuration: {
          ...formData.configuration,
          rubric: formData.configuration.rubric,
        },
      };
      if (isEditMode) {
        await updateActivity(activityId, payload);
        toast.success(
          status === 'draft'
            ? 'Draft updated successfully!'
            : editingStatus === 'draft'
              ? 'Activity published successfully!'
              : 'Activity updated successfully!',
        );
      } else {
        await addActivity(payload);
        toast.success(`Activity ${status === 'draft' ? 'saved as draft' : 'created successfully'}!`);
      }
      navigate('/mentor/activities');
    } catch (error) {
      console.error('Failed to save activity:', error);
      toast.error(error.response?.data?.message || error.message || 'Unable to save activity.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderConditionalFields = () => {
    switch (activityType) {
      case 'quiz':
        return <QuizConfigFields value={formData.configuration.quiz} onChange={(key, value) => updateConfiguration('quiz', { ...formData.configuration.quiz, [key]: value })} />;
      case 'coding':
        return <CodingConfigFields value={formData.configuration.coding} onChange={(key, value) => updateConfiguration('coding', { ...formData.configuration.coding, [key]: value })} />;
      case 'assignment':
      case 'case_study':
      case 'career':
        return <RubricBuilder value={formData.configuration.rubric} onChange={(value) => updateConfiguration('rubric', value)} />;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col lg:flex-row flex-wrap bg-gray-100 min-h-screen">
      {isSubmitting && <LoadingOverlay message={isEditMode ? 'Saving activity...' : 'Creating activity...'} />}
      <div className="w-full p-4 sm:p-6 lg:w-2/3">
        <Link to="/mentor/activities" className="mb-4 inline-block text-sm text-gray-600 hover:text-gray-900">
          &larr; Back to Activity
        </Link>
        <div className="p-8 bg-white rounded-lg shadow">
          {/* Section 1: Activity Information */}
          <section>
            <h2 className="text-lg font-semibold text-gray-800">1. Activity Information</h2>
            <div className="grid grid-cols-1 gap-6 mt-4 md:grid-cols-2">
              <div>
                <label htmlFor="title" className="block text-sm font-medium text-gray-700">Activity Title*</label>
                <input type="text" name="title" id="title" value={formData.title} onChange={handleInputChange} className="block w-full mt-1 border border-gray-300 px-3 py-2 rounded-md shadow-sm" placeholder="Enter activity title" />
              </div>
              <div>
                <label htmlFor="activityType" className="block text-sm font-medium text-gray-700">Activity Type*</label>
                <input type="text" name="activityType" id="activityType" value={activityType.replaceAll('_', ' ')} readOnly className="block w-full mt-1 px-3 py-2 bg-gray-100 border border-gray-300 rounded-md shadow-sm capitalize" />
              </div>
            </div>
            <div className="mt-6">
              <label htmlFor="description" className="block text-sm font-medium text-gray-700">Description</label>
              <div className="p-3 mt-1 border border-gray-300 rounded-md h-36">
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  className="block w-full border-0 resize-none focus:ring-0 focus:outline-none outline-none bg-transparent h-24 p-0"
                  placeholder="Enter a detailed description of the activity..."
                />
              </div>
            </div>
            <div className="mt-6">
              <label htmlFor="maxScore" className="block text-sm font-medium text-gray-700">Max Score</label>
              <input type="number" name="maxScore" id="maxScore" value={formData.maxScore} onChange={handleInputChange} className="block w-full mt-1 border border-gray-300 px-3 py-2 rounded-md shadow-sm" min="1" max="100" />
            </div>
            <div className="mt-6">
              <label htmlFor="tags" className="block text-sm font-medium text-gray-700">Tags</label>
              <input type="text" name="tags" id="tags" value={formData.tags.join(', ')} onChange={(e) => setFormData((prev) => ({ ...prev, tags: e.target.value.split(',').map((t) => t.trim()) }))} className="block w-full mt-1 border border-gray-300 px-3 py-2 rounded-md shadow-sm" placeholder="Add tags (e.g., SQL, Database, Basics)" />
            </div>
          </section>

          {/* Section 2: Assignment Details */}
          <section className="mt-8">
            <h2 className="text-lg font-semibold text-gray-800">2. Assignment Details</h2>
            <div className="grid grid-cols-1 gap-6 mt-4 md:grid-cols-3">
              <div>
                <label htmlFor="assignTo" className="block text-sm font-medium text-gray-700">Assign To*</label>
                <select id="assignTo" name="assignTo" value={formData.assignTo} onChange={handleInputChange} className="block w-full mt-1 border border-gray-300 px-3 py-2 rounded-md shadow-sm">
                  <option value="all">All Mentees</option>
                  {assignTargets.map((batch) => (
                    <option key={batch} value={batch}>Batch: {batch}</option>
                  ))}
                  {formData.assignTo && formData.assignTo !== 'all' && !assignTargets.includes(formData.assignTo) && (
                    <option value={formData.assignTo}>{formData.assignTo}</option>
                  )}
                </select>
              </div>
              <div>
                <label htmlFor="assignDate" className="block text-sm font-medium text-gray-700">Assign Date</label>
                <input type="date" name="assignDate" id="assignDate" value={formData.assignDate} onChange={handleInputChange} min={todayStr} className="block w-full mt-1 border border-gray-300 px-3 py-2 rounded-md shadow-sm" />
              </div>
              <div>
                <label htmlFor="dueDate" className="block text-sm font-medium text-gray-700">Due Date*</label>
                <input
                  type="date"
                  name="dueDate"
                  id="dueDate"
                  value={formData.dueDate}
                  onChange={handleInputChange}
                  min={todayStr}
                  className="block w-full mt-1 border border-gray-300 px-3 py-2 rounded-md shadow-sm"
                />
              </div>
            </div>
            <div className="mt-6">
              <label htmlFor="instructions" className="block text-sm font-medium text-gray-700">Instructions to Mentees</label>
              <textarea id="instructions" name="instructions" rows="3" value={formData.instructions} onChange={handleInputChange} className="block w-full mt-1 border border-gray-300 px-3 py-2 rounded-md shadow-sm" placeholder="Provide clear instructions for completing this activity..."></textarea>
            </div>
          </section>

          {/* Conditional Fields based on Type */}
          <section className="mt-8">
            {renderConditionalFields()}
          </section>

          {/* Section 3: Additional Settings */}
          <section className="mt-8">
            <h2 className="text-lg font-semibold text-gray-800">3. Additional Settings</h2>
            <div className="flex flex-wrap items-center gap-8 mt-4">
              <div className="flex items-center">
                <input id="enableDiscussion" name="enableDiscussion" type="checkbox" checked={formData.enableDiscussion} onChange={handleInputChange} className="w-4 h-4 text-indigo-600 border-gray-300 rounded" />
                <label htmlFor="enableDiscussion" className="ml-2 block text-sm text-gray-900">Enable Discussion</label>
              </div>
              <div className="flex items-center">
                <input id="allowFileSubmissions" name="allowFileSubmissions" type="checkbox" checked={formData.allowFileSubmissions} onChange={handleInputChange} className="w-4 h-4 text-indigo-600 border-gray-300 rounded" />
                <label htmlFor="allowFileSubmissions" className="ml-2 block text-sm text-gray-900">Allow File Submissions</label>
              </div>
              <div className="flex items-center">
                <input id="addToCalendar" name="addToCalendar" type="checkbox" checked={formData.addToCalendar} onChange={handleInputChange} className="w-4 h-4 text-indigo-600 border-gray-300 rounded" />
                <label htmlFor="addToCalendar" className="ml-2 block text-sm text-gray-900">Add to Calendar</label>
              </div>
            </div>
          </section>

          <div className="flex flex-col sm:flex-row justify-end gap-4 mt-8">
            <button type="button" onClick={() => navigate('/mentor/activities')} className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50" disabled={isSubmitting}>Cancel</button>
            <button type="button" onClick={(e) => handleSubmit(e, 'draft')} className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-100 border border-transparent rounded-md hover:bg-indigo-200" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save as Draft'}
            </button>
            <button type="submit" onClick={(e) => handleSubmit(e, 'published')} className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-700 disabled:opacity-50" disabled={isSubmitting}>
              {isSubmitting
                ? (isEditMode ? 'Saving...' : 'Creating...')
                : (isEditMode
                    ? (editingStatus === 'draft' ? 'Publish Activity' : 'Save Changes')
                    : 'Create Activity')}
            </button>
          </div>
        </div>
      </div>

      {/* Right Sidebar */}
      <div className="w-full p-4 sm:p-6 lg:w-1/3">
        <div className="sticky top-6">
          <ActivityTypePicker onSelect={handleTypeSelect} selectedType={activityType} />
          <div className="p-6 mt-6 bg-white rounded-lg shadow">
            <h3 className="font-semibold text-gray-800">Tips</h3>
            <ul className="mt-2 space-y-2 text-sm text-gray-600 list-disc list-inside">
              <li>Be clear and specific in your instructions.</li>
              <li>Set a realistic due date for completion.</li>
              <li>Enable discussion to encourage collaboration.</li>
              <li>Add relevant tags to help organize activities.</li>
            </ul>
          </div>
          <div className="p-6 mt-6 bg-white rounded-lg shadow">
            <h3 className="font-semibold text-gray-800">Preview</h3>
            <div className="flex items-center justify-center h-40 mt-4 bg-gray-100 rounded-lg">
              <p className="text-sm text-gray-500">Activity preview will appear here.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const CreateActivity = () => {
  const location = useLocation();
  const { activityId } = useParams();
  const isEditMode = Boolean(activityId);
  const { activities, loading: contextLoading } = useActivityContext();
  const [fetchedResult, setFetchedResult] = useState({ id: null, activity: null, error: '' });

  const existing = isEditMode
    ? activities.find((item) => String(item.id) === String(activityId)) || null
    : null;

  useEffect(() => {
    if (!isEditMode || existing || contextLoading) return undefined;

    let active = true;
    getActivityById(activityId)
      .then((activity) => {
        if (active) setFetchedResult({ id: activityId, activity, error: '' });
      })
      .catch((err) => {
        if (active) {
          setFetchedResult({
            id: activityId,
            activity: null,
            error: err.response?.data?.message || err.message || 'Unable to load activity.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [activityId, contextLoading, existing, isEditMode]);

  const resolvedActivity = existing || (String(fetchedResult.id) === String(activityId) ? fetchedResult.activity : null);
  const resolvedError = String(fetchedResult.id) === String(activityId) ? fetchedResult.error : '';

  if (isEditMode && !resolvedActivity && !resolvedError) {
    return <LoadingOverlay message="Loading activity..." />;
  }

  if (isEditMode && resolvedError) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="p-6 bg-white rounded-lg shadow border border-red-200">
          <p className="text-sm text-red-600 mb-4">{resolvedError}</p>
          <Link to="/mentor/activities" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
            &larr; Back to Activities
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ActivityForm
      key={isEditMode ? `edit-${resolvedActivity?.id}-${resolvedActivity?.status}` : `create-${location.state?.type || 'assignment'}`}
      activityId={activityId}
      initialActivity={resolvedActivity}
      defaultType={location.state?.type || 'assignment'}
    />
  );
};

export default CreateActivity;

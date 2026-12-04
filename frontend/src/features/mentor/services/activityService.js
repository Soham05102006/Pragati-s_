import api from "../../../services/api";

const LEGACY_TYPES = {
  Technical: "assignment",
  Behavioural: "case_study",
  Aptitude: "quiz",
  Design: "case_study",
  MCQ: "quiz",
  Coding: "coding",
  coding: "coding",
};

const normalizeActivity = (assessment) => ({
  id: assessment.id,
  title: assessment.title,
  type: assessment.activity_type || LEGACY_TYPES[assessment.type] || "assignment",
  status: assessment.status === "active" ? "published" : assessment.status,
  dueAt: assessment.due_at || null,
  createdAt: assessment.created_at,
  description: assessment.description || "",
  instructions: assessment.activity_instructions || "",
  assignTo: assessment.assign_to || "",
  assignDate: assessment.available_from || "",
  tags: assessment.activity_tags || [],
  configuration: assessment.activity_configuration || {},
  maxScore: assessment.total_marks,
  enableDiscussion: assessment.enable_discussion,
  allowFileSubmissions: assessment.allow_file_submissions,
  addToCalendar: assessment.add_to_calendar,
  assignedCount: 0,
  submissionCount: 0,
  isOwner: Boolean(assessment.is_owner),
});

export const getActivities = async () => {
  const response = await api.get("/mentor/assessments");
  const assessments = response.data?.assessments;
  if (!Array.isArray(assessments)) {
    throw new Error("The activity service returned an invalid response");
  }
  return assessments
    .filter((assessment) => assessment.activity_type)
    .map(normalizeActivity);
};

const ACTIVITY_ASSESSMENT_TYPES = {
  assignment: "Technical",
  quiz: "MCQ",
  case_study: "Design",
  coding: "Coding",
  session: "Design",
  career: "Behavioural",
  resource: "Technical",
};

const buildAssessmentPayload = (activity) => ({
  title: activity.title,
  type: ACTIVITY_ASSESSMENT_TYPES[activity.type],
  activity_type: activity.type,
  difficulty: "Easy",
  time_limit_minutes: Number(activity.configuration?.quiz?.timeLimit) || 30,
  max_attempts: Number(activity.configuration?.quiz?.maxAttempts) || 1,
  shuffle_questions: activity.configuration?.quiz?.randomizeOrder ?? true,
  total_marks: Number(activity.maxScore),
  status: activity.status,
  description: activity.description,
  activity_instructions: activity.instructions,
  due_at: activity.dueDate || activity.dueAt || null,
  available_from: activity.assignDate || null,
  assign_to: activity.assignTo || null,
  activity_tags: activity.tags || [],
  activity_configuration: activity.configuration || {},
  enable_discussion: activity.enableDiscussion,
  allow_file_submissions: activity.allowFileSubmissions,
  add_to_calendar: activity.addToCalendar,
});

export const getActivityById = async (activityId) => {
  const response = await api.get(`/mentor/assessments/${encodeURIComponent(activityId)}`);
  if (!response.data?.assessment) {
    throw new Error("The activity was not found");
  }
  return normalizeActivity(response.data.assessment);
};

export const createActivity = async (activity) => {
  const response = await api.post("/mentor/assessments", buildAssessmentPayload(activity));
  if (!response.data?.assessment) {
    throw new Error("The activity was not returned after saving");
  }
  return normalizeActivity({ ...response.data.assessment, is_owner: true });
};

export const updateActivity = async (activityId, activity) => {
  const response = await api.put(
    `/mentor/assessments/${encodeURIComponent(activityId)}`,
    buildAssessmentPayload(activity),
  );
  if (!response.data?.assessment) {
    throw new Error("The updated activity was not returned after saving");
  }
  return normalizeActivity({ ...response.data.assessment, is_owner: true });
};

export const publishActivity = async (activityId) => {
  const response = await api.patch(`/mentor/assessments/${encodeURIComponent(activityId)}/publish`);
  if (!response.data?.assessment) {
    throw new Error("The published activity was not returned");
  }
  return normalizeActivity({ ...response.data.assessment, is_owner: true });
};

export const removeActivity = async (activityId) => {
  await api.delete(`/mentor/assessments/${encodeURIComponent(activityId)}`);
};

export const getActivityAttempts = async (activityId) => {
  const response = await api.get(`/mentor/assessments/${encodeURIComponent(activityId)}/submissions`);
  if (!Array.isArray(response.data?.attempts)) {
    throw new Error("The activity attempts service returned an invalid response");
  }
  return response.data.attempts;
};

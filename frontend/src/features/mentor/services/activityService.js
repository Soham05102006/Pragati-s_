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

export const createActivity = async (activity) => {
  const assessmentType = {
    assignment: "Technical",
    quiz: "MCQ",
    case_study: "Design",
    coding: "Coding",
  }[activity.type];

  const response = await api.post("/mentor/assessments", {
    title: activity.title,
    type: assessmentType,
    activity_type: activity.type,
    difficulty: "Easy",
    time_limit_minutes: 30,
    total_marks: Number(activity.maxScore),
    status: activity.status,
    description: activity.description,
    activity_instructions: activity.instructions,
    due_at: activity.dueDate || activity.dueAt || null,
    available_from: activity.assignDate || null,
    assign_to: activity.assignTo || null,
    activity_tags: activity.tags || [],
    enable_discussion: activity.enableDiscussion,
    allow_file_submissions: activity.allowFileSubmissions,
    add_to_calendar: activity.addToCalendar,
  });
  if (!response.data?.assessment) {
    throw new Error("The activity was not returned after saving");
  }
  return normalizeActivity({ ...response.data.assessment, is_owner: true });
};

export const removeActivity = async (activityId) => {
  await api.delete(`/mentor/assessments/${encodeURIComponent(activityId)}`);
};

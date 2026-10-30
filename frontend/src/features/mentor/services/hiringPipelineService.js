import api from "../../../services/api";

const unwrap = (response) => response?.data ?? {};

export async function getHiringPipelineData(driveId) {
  const response = await api.get("/v1/mentor/pipeline", { params: driveId ? { driveId } : {} });
  return unwrap(response);
}

export async function saveDriveSkills(driveId, requiredSkills) {
  return unwrap(await api.patch(`/v1/mentor/drives/${driveId}/skills`, { requiredSkills }));
}

export async function saveReadinessThreshold(driveId, minimumReadinessScore) {
  return unwrap(await api.patch(`/v1/mentor/drives/${driveId}/readiness-threshold`, { minimumReadinessScore: Number(minimumReadinessScore) }));
}

export async function updateCourseHiringRelevant(courseId, hiringRelevant) {
  return unwrap(await api.patch(`/v1/mentor/courses/${courseId}/hiring-relevant`, { hiringRelevant }));
}

export async function updateProjectHiringRelevant(projectId, hiringRelevant) {
  return unwrap(await api.patch(`/v1/mentor/projects/${projectId}/hiring-relevant`, { hiringRelevant }));
}

export async function updateStudentShortlist(studentId, shortlisted) {
  return unwrap(await api.patch(`/v1/mentor/students/${studentId}/shortlist`, { shortlisted }));
}

export async function saveStudentRecommendation(studentId, recommendation) {
  return unwrap(await api.patch(`/v1/mentor/students/${studentId}/recommendation`, { recommendation }));
}

export async function getMentorSubmissions() {
  const response = await api.get("/v1/mentor/submissions");
  return unwrap(response).submissions || [];
}

export async function sendStudentNudge(studentId) {
  return unwrap(await api.post(`/v1/mentor/students/${studentId}/nudge`));
}

import api from "../../../services/api";

export async function getMentorSubmissions() {
  const response = await api.get("/v1/mentor/submissions");
  return response.data?.submissions || [];
}

export async function sendStudentNudge(studentId) {
  const response = await api.post(`/v1/mentor/students/${studentId}/nudge`);
  return response.data;
}

export async function saveSubmissionGrade(source, submissionId, score) {
  const response = await api.patch(`/v1/mentor/submissions/${source}/${submissionId}/grade`, { score: Number(score) });
  return response.data;
}

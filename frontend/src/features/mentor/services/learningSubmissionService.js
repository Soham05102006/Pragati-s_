import api from "../../../services/api";

export async function getLearningSubmissions() {
  const response = await api.get("/mentor/learning-submissions");
  if (!response.data?.success || !Array.isArray(response.data?.submissions)) {
    throw new Error(response.data?.message || "Invalid learning submissions response");
  }
  return response.data.submissions;
}

export async function saveLearningSubmissionReview(source, submissionId, review) {
  const response = await api.patch(
    `/mentor/learning-submissions/${encodeURIComponent(source)}/${encodeURIComponent(submissionId)}/grade`,
    review,
  );
  if (!response.data?.success) {
    throw new Error(response.data?.message || "Unable to save submission review");
  }
  return response.data;
}

import api from "../../../services/api";

export async function getAnalyticsData(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== null && value !== undefined && value !== "" && !String(value).startsWith("All ")) {
      params.set(key, String(value));
    }
  }
  const response = await api.get(`/mentor/analytics?${params.toString()}`);
  if (!response.data?.success) {
    throw new Error(response.data?.message || "Invalid analytics response");
  }
  return response.data;
}

export async function getAnalyticsEntities() {
  const response = await api.get("/mentor/analytics/entities");
  if (!response.data?.success || !response.data?.data) {
    throw new Error(response.data?.message || "Invalid analytics entities response");
  }
  return response.data.data;
}

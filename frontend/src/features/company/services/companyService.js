import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL}/api/v1/company`
    : "http://localhost:5001/api/v1/company",
});

const getBackendAssetUrl = (url) => {
  if (!url || /^https?:\/\//i.test(url)) return url;
  return `${new URL(API.defaults.baseURL).origin}${url.startsWith("/") ? "" : "/"}${url}`;
};
/* Add Token To Every Request */

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

/* Dashboard Stats */

export const getDashboardStats = async () => {
  const response = await API.get("/dashboard/stats");

  return response.data;
};

/* Funnel Data */

export const getFunnelData = async () => {
  const response = await API.get("/dashboard/funnel");

  return response.data;
};

/* College Stats */

export const getCollegeStats = async () => {
  const response = await API.get("/dashboard/college-stats");

  return response.data;
};

/* Activity Feed */

export const getActivityFeed = async () => {
  const response = await API.get("/dashboard/activity");

  return response.data;
};

/* Company Settings */

export const getCompanySettings = async () => {
  const response = await API.get("/settings");

  return { ...response.data, companyLogo: getBackendAssetUrl(response.data.companyLogo) };
};

export const updateCompanySettings = async (settingsData) => {
  const response = await API.put("/settings", settingsData);

  return response.data;
};

export const uploadCompanyLogo = async (file) => {
  const formData = new FormData();

  formData.append("logo", file);

  const response = await API.post("/logo", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return { ...response.data, logoUrl: getBackendAssetUrl(response.data.logoUrl) };
};

/* Company Team Members */

export const getCompanyTeam = async () => {
  const response = await API.get("/team");
  return response.data;
};

export const addCompanyTeamMember = async (memberData) => {
  const response = await API.post("/team", memberData);
  return response.data;
};

export const updateCompanyTeamMember = async (id, memberData) => {
  const response = await API.patch(`/team/${id}`, memberData);
  return response.data;
};

export const deleteCompanyTeamMember = async (id) => {
  const response = await API.delete(`/team/${id}`);
  return response.data;
};

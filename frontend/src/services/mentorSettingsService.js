import apiClient from "./api.js";

const mentorSettingsService = {
  async getSettings() {
    const response = await apiClient.get("/mentor/settings");
    return response.data;
  },

  async saveSettings(settings) {
    const response = await apiClient.patch("/mentor/settings", settings);
    return response.data;
  },
};

export default mentorSettingsService;

import api from "../../../services/api";

export const loginApi = async (credentials) => {
  try {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  } catch (error) {
    const error_message = error.response?.data?.message || 'Network error';
    return { success: false, message: error_message };
  }
};

export const verifyTwoFactorApi = async ({ twoFactorToken, code }) => {
  try {
    const response = await api.post('/auth/verify-2fa', { twoFactorToken, code });
    return response.data;
  } catch (error) {
    const error_message = error.response?.data?.message || 'Network error';
    return { success: false, message: error_message };
  }
};

export const registerApi = async (userData, role) => {
  try {
    const response = await api.post('/auth/register', { ...userData, role });
    return response.data;
  } catch (error) {
    const error_message = error.response?.data?.message || error.response?.data?.error || 'Network error';
    return { success: false, message: error_message };
  }
};

export const changePasswordApi = async (passwordData) => {
  try {
    const response = await api.post('/auth/change-password', passwordData);
    return response.data;
  } catch (error) {
    const error_message = error.response?.data?.message || error.response?.data?.error || 'Network error';
    return { success: false, message: error_message };
  }
};

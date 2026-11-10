import api from "../../../services/api";

export const loginApi = async (credentials) => {
  try {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  } catch (error) {
    const errro_message = error.response?.data?.message || 'Network error';
    return { success: false, message: errro_message };
  }
};

export const registerApi = async (userData, role) => {
  try {
    const response = await api.post('/auth/register', { ...userData, role });
    return response.data;
  } catch (error) {
    const errro_message = error.response?.data?.message || error.response?.data?.error || 'Network error';
    return { success: false, message: errro_message };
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


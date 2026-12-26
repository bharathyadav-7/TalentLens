import { apiRequest } from './client';

export const profileApi = {
  getMe() {
    return apiRequest('/profile/me');
  },
  updateMe(payload) {
    return apiRequest('/profile/me', { method: 'PUT', body: payload });
  },
  uploadResume(file) {
    const formData = new FormData();
    formData.append('resume', file);
    return apiRequest('/profile/resume', { method: 'POST', body: formData });
  },
  deleteResume() {
    return apiRequest('/profile/resume', { method: 'DELETE' });
  },
};

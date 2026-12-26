import { apiRequest } from './client';

export const authApi = {
  register(payload) {
    return apiRequest('/auth/register', { method: 'POST', body: payload }, { retry: false });
  },
  verifyEmail(payload) {
    return apiRequest('/auth/verify-email', { method: 'POST', body: payload }, { retry: false });
  },
  resendVerification(email) {
    return apiRequest('/auth/resend-verification', { method: 'POST', body: { email } }, { retry: false });
  },
  login(payload) {
    return apiRequest('/auth/login', { method: 'POST', body: payload }, { retry: false });
  },
  forgotPassword(email) {
    return apiRequest('/auth/forgot-password', { method: 'POST', body: { email } }, { retry: false });
  },
  resetPassword(payload) {
    return apiRequest('/auth/reset-password', { method: 'POST', body: payload }, { retry: false });
  },
  logout() {
    return apiRequest('/auth/logout', { method: 'POST' }, { retry: false });
  },
  me() {
    return apiRequest('/auth/me');
  },
  checkRole(role) {
    return apiRequest(`/protected/${role}`);
  },
  checkOwnership(userId) {
    return apiRequest(`/protected/users/${userId}`);
  },
};

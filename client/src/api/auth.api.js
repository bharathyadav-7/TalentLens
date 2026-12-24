import { apiRequest } from './client';

export const authApi = {
  register(payload) {
    return apiRequest('/auth/register', { method: 'POST', body: payload }, { retry: false });
  },
  login(payload) {
    return apiRequest('/auth/login', { method: 'POST', body: payload }, { retry: false });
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

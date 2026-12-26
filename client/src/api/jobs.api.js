import { apiRequest } from './client';

function toQueryString(params = {}) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export const jobsApi = {
  list(params = {}) {
    return apiRequest(`/jobs${toQueryString(params)}`);
  },
  listMine(params = {}) {
    return apiRequest(`/jobs/mine${toQueryString(params)}`);
  },
  getById(id) {
    return apiRequest(`/jobs/${id}`);
  },
  create(payload) {
    return apiRequest('/jobs', { method: 'POST', body: payload });
  },
  update(id, payload) {
    return apiRequest(`/jobs/${id}`, { method: 'PUT', body: payload });
  },
  close(id) {
    return apiRequest(`/jobs/${id}/close`, { method: 'PATCH' });
  },
  reopen(id) {
    return apiRequest(`/jobs/${id}/reopen`, { method: 'PATCH' });
  },
  remove(id) {
    return apiRequest(`/jobs/${id}`, { method: 'DELETE' });
  },
};

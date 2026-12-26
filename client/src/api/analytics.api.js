import { apiRequest } from './client';

export const analyticsApi = {
  getOverview() {
    return apiRequest('/analytics/overview');
  },
};

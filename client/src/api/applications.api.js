import { apiRequest } from './client';

export const applicationsApi = {
  previewMatch(jobId) {
    return apiRequest(`/jobs/${jobId}/match-preview`);
  },
  apply(jobId, coverNote = '') {
    return apiRequest(`/jobs/${jobId}/apply`, {
      method: 'POST',
      body: { coverNote },
    });
  },
  listMine() {
    return apiRequest('/applications/mine');
  },
  listRankedApplicants(jobId) {
    return apiRequest(`/jobs/${jobId}/applicants`);
  },
  updateStatus(applicationId, status, note = '') {
    return apiRequest(`/applications/${applicationId}/status`, {
      method: 'PATCH',
      body: { status, note },
    });
  },
  undoStatus(applicationId, note = '') {
    return apiRequest(`/applications/${applicationId}/undo-status`, {
      method: 'POST',
      body: { note },
    });
  },
  saveNotes(applicationId, recruiterNotes) {
    return apiRequest(`/applications/${applicationId}/notes`, {
      method: 'PATCH',
      body: { recruiterNotes },
    });
  },
  rescore(applicationId) {
    return apiRequest(`/applications/${applicationId}/rescore`, {
      method: 'POST',
    });
  },
};

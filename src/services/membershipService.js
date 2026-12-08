import api from './api';

const membershipService = {
  getMemberships: (params) => api.get('/memberships', { params }),
  getMembership: (id) => api.get(`/memberships/${id}`),
  createMembership: (payload) => api.post('/memberships', payload),
  updateMembership: (id, payload) => api.put(`/memberships/${id}`, payload),
  deleteMembership: (id, permanent = false) =>
    api.delete(`/memberships/${id}${permanent ? '?permanent=true' : ''}`),
  assignStudents: (id, studentIds, notes = '') =>
    api.post(`/memberships/${id}/students`, { studentIds, notes }),
  unassignStudent: (id, studentId) =>
    api.delete(`/memberships/${id}/students/${studentId}`),
  updateStudentProgramProgress: (id, studentId, programId, payload) =>
    api.patch(`/memberships/${id}/students/${studentId}/programs/${programId}`, payload),

  // Separate Membership Dashboard APIs
  getDashboard: (params) => api.get('/memberships/dashboard', { params }),
  getDashboardStats: (params) => api.get('/memberships/dashboard/stats', { params }),
  getDashboardOverview: (params) => api.get('/memberships/dashboard/overview', { params }),
  getDashboardCharts: (params) => api.get('/memberships/dashboard/charts', { params }),

  // Individual Program Completion Tracking APIs
  listAssignmentProgress: (params) => api.get('/memberships/progress', { params }),
  getAssignmentProgress: (assignmentId) =>
    api.get(`/memberships/assignments/${assignmentId}/progress`),
  updateIndividualProgramProgress: (assignmentId, programId, payload) =>
    api.patch(`/memberships/assignments/${assignmentId}/programs/${programId}/progress`, payload),

  // Automatic Remaining Membership Balance APIs
  listBalances: (params) => api.get('/memberships/balances', { params }),
  getBalancesForMembership: (id) => api.get(`/memberships/${id}/balances`),
  getAssignmentBalance: (assignmentId) =>
    api.get(`/memberships/assignments/${assignmentId}/balance`),
  recalculateAssignmentBalance: (assignmentId, notes = '') =>
    api.post(`/memberships/assignments/${assignmentId}/balance/recalculate`, { notes }),
};

export default membershipService;

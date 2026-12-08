import api from './api';

const membershipPackageService = {
  getPackages: (params) => api.get('/membership-packages', { params }),
  getPackage: (id) => api.get(`/membership-packages/${id}`),
  createPackage: (payload) => api.post('/membership-packages', payload),
  updatePackage: (id, payload) => api.put(`/membership-packages/${id}`, payload),
  deletePackage: (id, permanent = false) =>
    api.delete(`/membership-packages/${id}${permanent ? '?permanent=true' : ''}`),

  // Package Membership Assignment & Separate Student Membership View
  listPackageAssignments: (params) => api.get('/memberships/package-assignments', { params }),
  getPackageAssignment: (id) => api.get(`/memberships/package-assignments/${id}`),
  assignPackageToStudent: (payload) => api.post('/memberships/package-assignments', payload),
  updatePackageAssignmentStatus: (id, payload) =>
    api.patch(`/memberships/package-assignments/${id}/status`, payload),
  getStudentMembershipInfo: (studentId) => api.get(`/memberships/student-info/${studentId}`),
};

export default membershipPackageService;

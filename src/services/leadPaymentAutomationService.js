import api from './api';

const leadPaymentAutomationService = {
  getMeta: () => api.get('/lead-payment-automation/meta'),
  getMappings: () => api.get('/lead-payment-automation/mappings'),
  createMapping: (payload) => api.post('/lead-payment-automation/mappings', payload),
  updateMapping: (id, payload) => api.put(`/lead-payment-automation/mappings/${id}`, payload),
  getReferences: () => api.get('/lead-payment-automation/references'),
  linkLeadReference: (payload) => api.post('/lead-payment-automation/references', payload),
  getAuditHistory: (params) => api.get('/lead-payment-automation/audit-history', { params }),
  getEventLogs: () => api.get('/lead-payment-automation/event-logs'),
};

export default leadPaymentAutomationService;

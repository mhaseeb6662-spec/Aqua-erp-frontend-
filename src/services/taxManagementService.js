import api from './api';

const taxManagementService = {
  getConfigs: (params) => api.get('/tax-management/configs', { params }),
  createConfig: (payload) => api.post('/tax-management/configs', payload),
  updateConfig: (id, payload) => api.put(`/tax-management/configs/${id}`, payload),
  deleteConfig: (id, params) => api.delete(`/tax-management/configs/${id}`, { params }),
  getConfigHistory: (id) => api.get(`/tax-management/configs/${id}/history`),
  calculateTax: (payload) => api.post('/tax-management/calculate', payload),
  getInvoiceTaxRecord: (invoiceId) => api.get(`/tax-management/invoices/${invoiceId}/tax-record`),
};

export default taxManagementService;

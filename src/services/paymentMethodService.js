import api from './api';

const paymentMethodService = {
  getSupportedMethods: () => api.get('/payment-methods/supported'),
  getConfigs: (params) => api.get('/payment-methods/configs', { params }),
  createConfig: (payload) => api.post('/payment-methods/configs', payload),
  updateConfig: (id, payload) => api.put(`/payment-methods/configs/${id}`, payload),
  getEligibleInvoices: (params) => api.get('/payment-methods/eligible-invoices', { params }),
  getSelections: (params) => api.get('/payment-methods/selections', { params }),
  createSelection: (payload) => api.post('/payment-methods/selections', payload),
  updateSelection: (id, payload) => api.put(`/payment-methods/selections/${id}`, payload),
  getExistingPaymentsByMethod: (params) =>
    api.get('/payment-methods/payments-overview', { params }),
};

export default paymentMethodService;

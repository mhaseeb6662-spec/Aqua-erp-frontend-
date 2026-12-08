import api from './api';

const paymentLinkShareService = {
  getIntegrationStatus: () => api.get('/payment-link-sharing/integration-status'),
  getEligibleInvoices: (params) => api.get('/payment-link-sharing/eligible-invoices', { params }),
  generateOrRetrieveLink: (payload) => api.post('/payment-link-sharing/links', payload),
  shareByEmail: (payload) => api.post('/payment-link-sharing/share/email', payload),
  shareByWhatsApp: (payload) => api.post('/payment-link-sharing/share/whatsapp', payload),
  getHistory: (params) => api.get('/payment-link-sharing/history', { params }),
};

export default paymentLinkShareService;

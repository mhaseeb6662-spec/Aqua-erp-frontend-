import api from './api';

const paymentService = {
  getPaymentLinks: (customerId) => api.get('/payment-links', { params: { customerId } }),
  generatePaymentLink: (payload) => api.post('/payment-links', payload),
  cancelPaymentLink: (id) => api.patch(`/payment-links/${id}/cancel`),
  getAvailableProviders: () => api.get('/payments/providers'),
  createCheckoutSession: (payload) => api.post('/payments/checkout', payload),
  getPublicPaymentLink: (token) => api.get(`/payment-links/public/${token}`),
  createPublicCheckoutSession: (token, payload) => api.post(`/payment-links/public/${token}/checkout`, payload),
  confirmPublicPaymentLink: (token, payload) => api.post(`/payment-links/public/${token}/confirm`, payload),
};

export default paymentService;

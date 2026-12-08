import api from './api';

const refundPdfService = {
  listRefunds: (params) => api.get('/refund-documents', { params }),
  getDetails: (refundId) => api.get(`/refund-documents/${refundId}`),
  generatePdf: (refundId, data = {}) => api.post(`/refund-documents/${refundId}/generate`, data),
  downloadPdf: (refundId, params = {}) =>
    api.get(`/refund-documents/${refundId}/download`, {
      params,
      responseType: 'blob',
    }),
  getHistory: (refundId) => api.get(`/refund-documents/${refundId}/history`),
};

export default refundPdfService;

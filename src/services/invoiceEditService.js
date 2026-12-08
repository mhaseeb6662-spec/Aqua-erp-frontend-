import api from './api';

const invoiceEditService = {
  searchInvoices: (params) => api.get('/invoice-editing/search', { params }),
  getInvoiceForEdit: (id) => api.get(`/invoice-editing/${id}`),
  previewEdit: (id, payload) => api.post(`/invoice-editing/${id}/preview`, payload),
  updateInvoice: (id, payload) => api.put(`/invoice-editing/${id}`, payload),
  getEditHistory: (id) => api.get(`/invoice-editing/${id}/history`),
};

export default invoiceEditService;

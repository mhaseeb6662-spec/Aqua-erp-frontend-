import api from './api';

const manualInvoiceService = {
  getConfig: () => api.get('/manual-invoices/config'),
  searchStudents: (params) => api.get('/manual-invoices/students', { params }),
  getStudentDetails: (studentId) => api.get(`/manual-invoices/students/${studentId}`),
  getPrograms: (params) => api.get('/manual-invoices/programs', { params }),
  previewInvoice: (payload) => api.post('/manual-invoices/preview', payload),
  createManualInvoice: (payload) => api.post('/manual-invoices', payload),
  downloadInvoicePdf: (invoiceId) =>
    api.get(`/manual-invoices/${invoiceId}/pdf`, { responseType: 'blob' }),
};

export default manualInvoiceService;

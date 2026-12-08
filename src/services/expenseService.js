import api from './api';

const expenseService = {
  getCategories: (params) => api.get('/expenses/categories', { params }),
  createCategory: (payload) => api.post('/expenses/categories', payload),
  updateCategory: (categoryId, payload) =>
    api.put(`/expenses/categories/${categoryId}`, payload),
  getExpenses: (params) => api.get('/expenses', { params }),
  getExpenseHistory: (params) => api.get('/expenses/history', { params }),
  getExpenseAnalytics: (params) => api.get('/expenses/reports/analytics', { params }),
  exportExpenseReportExcel: (params) =>
    api.get('/expenses/reports/export/excel', { params, responseType: 'blob' }),
  exportExpenseReportPdf: (params) =>
    api.get('/expenses/reports/export/pdf', { params, responseType: 'blob' }),
  downloadDetailedExpenseHistory: (params) =>
    api.get('/expenses/reports/history/download', { params, responseType: 'blob' }),
  getExpense: (id) => api.get(`/expenses/${id}`),
  createExpense: (payload) => api.post('/expenses', payload),
  updateExpense: (id, payload) => api.put(`/expenses/${id}`, payload),
  voidExpense: (id, payload) => api.post(`/expenses/${id}/void`, payload),
  deleteExpense: (id, reason = '') =>
    api.delete(`/expenses/${id}`, { data: { reason } }),
};

export default expenseService;

import api from './api';

const creditWalletService = {
  getWallets: (params) => api.get('/credit-wallets', { params }),
  getWallet: (id) => api.get(`/credit-wallets/${id}`),
  getWalletByStudent: (studentId) => api.get(`/credit-wallets/student/${studentId}`),
  getEligibleStudents: (params) => api.get('/credit-wallets/eligible-students', { params }),
  createWallet: (payload) => api.post('/credit-wallets', payload),
  updateWalletStatus: (id, payload) => api.patch(`/credit-wallets/${id}/status`, payload),

  // Configurable Credit Reasons
  getCreditReasons: (params) => api.get('/credit-wallets/reasons', { params }),
  createCreditReason: (payload) => api.post('/credit-wallets/reasons', payload),
  updateCreditReason: (reasonId, payload) => api.patch(`/credit-wallets/reasons/${reasonId}`, payload),

  // Immutable Credit Transactions, History, Details, Reversal & Export
  getCreditTransactions: (params) => api.get('/credit-wallets/transactions', { params }),
  getCreditTransaction: (id) => api.get(`/credit-wallets/transactions/${id}`),
  addCredit: (payload) => api.post('/credit-wallets/transactions/add-credit', payload),
  reverseCreditTransaction: (id, payload) =>
    api.post(`/credit-wallets/transactions/${id}/reverse`, payload),
  exportCreditTransactionsCsv: (params) =>
    api.get('/credit-wallets/transactions/export', { params, responseType: 'blob' }),

  // Invoice Credit Applications & Automatic Deductions
  getStudentCreditContext: (studentId) =>
    api.get(`/credit-wallets/applications/student/${studentId}/context`),
  listCreditApplications: (params) => api.get('/credit-wallets/applications', { params }),
  applyCreditToInvoice: (payload) => api.post('/credit-wallets/applications/apply', payload),
  reverseCreditApplication: (id, payload) =>
    api.post(`/credit-wallets/applications/${id}/reverse`, payload),

  // Independent Credit Wallet Reports, Statements & Audit Logs
  getCreditSummaryReport: (params) => api.get('/credit-wallets/reports/summary', { params }),
  getStudentCreditStatement: (studentId, params) =>
    api.get(`/credit-wallets/reports/statement/${studentId}`, { params }),
  exportCreditSummaryExcel: (params) =>
    api.get('/credit-wallets/reports/summary/export', { params, responseType: 'blob' }),
  exportCreditHistoryExcel: (params) =>
    api.get('/credit-wallets/reports/history/export', { params, responseType: 'blob' }),
  exportStudentStatementPdf: (studentId, params) =>
    api.get(`/credit-wallets/reports/statement/${studentId}/pdf`, {
      params,
      responseType: 'blob',
    }),
  logReportExportAudit: (payload) => api.post('/credit-wallets/reports/export-audit', payload),
  getReportAuditLogs: () => api.get('/credit-wallets/reports/audit-logs'),
};

export default creditWalletService;

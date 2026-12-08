import api from './api';

const transactionTraceabilityService = {
  search: (params) => api.get('/transaction-traceability/search', { params }),
  trace: (type = 'auto', ref) =>
    api.get(
      `/transaction-traceability/trace/${encodeURIComponent(type)}/${encodeURIComponent(ref)}`
    ),
  getAuditLogs: () => api.get('/transaction-traceability/audit-logs'),
};

export default transactionTraceabilityService;

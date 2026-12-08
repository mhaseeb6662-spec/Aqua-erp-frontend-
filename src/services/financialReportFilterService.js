import api from './api';

const financialReportFilterService = {
  getProgramsAndBounds: (params) => api.get('/financial-report-filters/programs', { params }),
  getFilteredReport: (params) => api.get('/financial-report-filters/report', { params }),
  exportFilteredCsv: (params) =>
    api.get('/financial-report-filters/export/csv', { params, responseType: 'blob' }),
};

export default financialReportFilterService;

import api from './api';

const transactionReferenceService = {
  resolve: (type = 'auto', ref) =>
    api.get(`/transaction-references/${encodeURIComponent(type)}/${encodeURIComponent(ref)}`),
};

export default transactionReferenceService;

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Filter,
  History,
  PlusCircle,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import creditWalletService from '../../services/creditWalletService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

const TYPE_BADGE = {
  CREDIT_ADDED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  CREDIT_USED: 'bg-amber-50 text-amber-800 border border-amber-200',
  CREDIT_ADJUSTMENT: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  ADJUSTMENT: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  REVERSAL: 'bg-rose-50 text-rose-700 border border-rose-200',
};

const STATUS_BADGE = {
  POSTED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  REVERSED: 'bg-rose-50 text-rose-700 border border-rose-200',
};

function formatDateTime(value) {
  if (!value) return '—';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-AE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function shortId(id) {
  if (!id) return '—';
  const s = String(id);
  return s.length > 10 ? `${s.slice(0, 6)}...${s.slice(-4)}` : s;
}

export default function CreditTransactionHistory() {
  const { hasPermission } = useAuth();
  const canExport = hasPermission('credit-wallets:export');
  const canAddCredit = hasPermission('credit-wallets:add-credit');

  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({
    totalTransactions: 0,
    totalCreditAdded: 0,
    totalCreditUsed: 0,
    postedCount: 0,
    reversedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Filters
  const [studentSearch, setStudentSearch] = useState('');
  const [walletCode, setWalletCode] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [transactionType, setTransactionType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');

  // Pagination
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  const buildFilterParams = useCallback(
    () => ({
      studentSearch: studentSearch.trim() || undefined,
      walletCode: walletCode.trim() || undefined,
      transactionId: transactionId.trim() || undefined,
      transactionType: transactionType !== 'all' ? transactionType : undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      sortOrder,
    }),
    [
      studentSearch,
      walletCode,
      transactionId,
      transactionType,
      statusFilter,
      dateFrom,
      dateTo,
      sortOrder,
    ]
  );

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await creditWalletService.getCreditTransactions({
        ...buildFilterParams(),
        page,
        limit,
      });
      const payload = res.data?.data || {};
      setTransactions(payload.transactions || []);
      if (payload.summary) setSummary(payload.summary);
      setMeta(res.data?.meta || { total: 0, totalPages: 1 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load credit transaction history.');
    } finally {
      setLoading(false);
    }
  }, [buildFilterParams, page, limit]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHistory();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadHistory]);

  const handleResetFilters = () => {
    setStudentSearch('');
    setWalletCode('');
    setTransactionId('');
    setTransactionType('all');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setSortOrder('desc');
    setPage(1);
  };

  const handleExportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await creditWalletService.exportCreditTransactionsCsv(buildFilterParams());
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `credit-transaction-history-${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Credit transaction history exported.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not export credit transaction history.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/credit-wallets"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-ocean-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Credit Wallets
            </Link>
            <div className="flex items-center gap-2">
              <History className="w-6 h-6 text-ocean-600" />
              <h1 className="text-2xl font-bold text-slate-900">Credit Transaction History</h1>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Immutable audit trail of all student credit wallet additions, utilizations, adjustments, and reversals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {canExport && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={exporting}
                className="btn-secondary inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                {exporting ? 'Exporting CSV...' : 'Export CSV'}
              </button>
            )}
            {canAddCredit && (
              <Link
                to="/credit-wallets/add-credit"
                className="btn-primary inline-flex items-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                Add Credit
              </Link>
            )}
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Matching Transactions</span>
              <History className="w-4 h-4 text-ocean-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">{summary.totalTransactions}</p>
            <p className="text-xs text-slate-500 mt-1">
              {summary.postedCount} posted · {summary.reversedCount} reversed
            </p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Total Credit Added</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-700 mt-2">
              {formatAED(summary.totalCreditAdded)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Filtered credit additions</p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Total Credit Used / Reversed</span>
              <TrendingDown className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {formatAED(summary.totalCreditUsed)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Filtered credit debits</p>
          </div>

          <div className="card p-5 bg-slate-50/70">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Audit Integrity</span>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-sm font-bold text-slate-800 mt-2">Immutable Running Ledger</p>
            <p className="text-xs text-slate-500 mt-1">
              Posted entries are never overwritten or deleted.
            </p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="card p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => {
                  setStudentSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Student search (name, ID, email)..."
                className="input-field pl-9"
              />
            </div>

            <div>
              <input
                type="text"
                value={walletCode}
                onChange={(e) => {
                  setWalletCode(e.target.value.toUpperCase());
                  setPage(1);
                }}
                placeholder="Wallet ID (e.g. WLT-1001)..."
                className="input-field font-mono uppercase"
              />
            </div>

            <div>
              <input
                type="text"
                value={transactionId}
                onChange={(e) => {
                  setTransactionId(e.target.value.toUpperCase());
                  setPage(1);
                }}
                placeholder="Transaction ID or Reference..."
                className="input-field font-mono uppercase"
              />
            </div>

            <div>
              <select
                value={transactionType}
                onChange={(e) => {
                  setTransactionType(e.target.value);
                  setPage(1);
                }}
                className="input-field"
                aria-label="Transaction type filter"
              >
                <option value="all">All Transaction Types</option>
                <option value="CREDIT_ADDED">Credit Added</option>
                <option value="CREDIT_USED">Credit Used</option>
                <option value="CREDIT_ADJUSTMENT">Credit Adjustment</option>
                <option value="REVERSAL">Reversal Entry</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="label-field text-xs">Date From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="input-field"
              />
            </div>

            <div>
              <label className="label-field text-xs">Date To</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="input-field"
              />
            </div>

            <div>
              <label className="label-field text-xs">Transaction Status</label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="input-field"
              >
                <option value="all">All Statuses</option>
                <option value="POSTED">Posted</option>
                <option value="REVERSED">Reversed</option>
              </select>
            </div>

            <div>
              <label className="label-field text-xs">Ordering</label>
              <select
                value={sortOrder}
                onChange={(e) => {
                  setSortOrder(e.target.value);
                  setPage(1);
                }}
                className="input-field"
              >
                <option value="desc">Newest First</option>
                <option value="asc">Oldest First (Chronological)</option>
              </select>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-secondary w-full inline-flex items-center justify-center gap-1.5 text-xs"
              >
                <Filter className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            </div>
          </div>
        </div>

        {/* History Table */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-12">
              <Loader label="Loading credit transaction history..." />
            </div>
          ) : transactions.length === 0 ? (
            <div className="p-12 text-center">
              <History className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-800">
                No Credit Transactions Found
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                No wallet credit movements match your current search or filter criteria.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 font-semibold">
                    <tr>
                      <th className="px-3.5 py-3">Transaction ID</th>
                      <th className="px-3.5 py-3">Transaction Date</th>
                      <th className="px-3.5 py-3">Student ID</th>
                      <th className="px-3.5 py-3">Student Name</th>
                      <th className="px-3.5 py-3">Wallet ID</th>
                      <th className="px-3.5 py-3">Type</th>
                      <th className="px-3.5 py-3 text-right">Credit Added</th>
                      <th className="px-3.5 py-3 text-right">Credit Used</th>
                      <th className="px-3.5 py-3">Reference</th>
                      <th className="px-3.5 py-3 text-right">Prev Balance</th>
                      <th className="px-3.5 py-3 text-right">New Balance</th>
                      <th className="px-3.5 py-3">Status</th>
                      <th className="px-3.5 py-3">Created By</th>
                      <th className="px-3.5 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {transactions.map((t) => (
                      <tr key={t._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3.5 py-3 font-mono text-xs font-bold text-ocean-700 whitespace-nowrap">
                          <Link
                            to={`/credit-wallets/transactions/${t._id}`}
                            className="hover:underline"
                          >
                            {t.transactionId}
                          </Link>
                        </td>
                        <td className="px-3.5 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTime(t.transactionDate || t.createdAt)}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {t.studentCode || shortId(t.studentId)}
                        </td>
                        <td className="px-3.5 py-3 font-medium text-slate-900 whitespace-nowrap">
                          {t.studentName}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-xs font-semibold whitespace-nowrap">
                          <Link
                            to={`/credit-wallets/${t.walletId}`}
                            className="text-slate-700 hover:text-ocean-700 hover:underline"
                          >
                            {t.walletCode}
                          </Link>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <span
                            className={`badge ${
                              TYPE_BADGE[t.transactionType] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {t.transactionType}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                          {t.creditAdded > 0 ? `+ ${formatAED(t.creditAdded)}` : '—'}
                        </td>
                        <td className="px-3.5 py-3 text-right font-semibold text-rose-700 whitespace-nowrap">
                          {t.creditUsed > 0 ? `- ${formatAED(t.creditUsed)}` : '—'}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {t.referenceNumber}
                        </td>
                        <td className="px-3.5 py-3 text-right text-xs text-slate-600 whitespace-nowrap">
                          {formatAED(t.previousBalance)}
                        </td>
                        <td className="px-3.5 py-3 text-right text-xs font-bold text-slate-900 whitespace-nowrap">
                          {formatAED(t.newBalance)}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <span
                            className={`badge ${
                              STATUS_BADGE[t.transactionStatus] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {t.transactionStatus}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {t.createdByName}
                        </td>
                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          <Link
                            to={`/credit-wallets/transactions/${t._id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-4 py-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50">
                <p className="text-xs text-slate-500">
                  Showing <span className="font-semibold text-slate-700">{transactions.length}</span>{' '}
                  of <span className="font-semibold text-slate-700">{meta.total || 0}</span>{' '}
                  transactions
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Previous
                  </button>
                  <span className="text-xs font-medium text-slate-600 px-2">
                    Page {page} of {Math.max(1, meta.totalPages || 1)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= (meta.totalPages || 1)}
                    onClick={() => setPage((p) => p + 1)}
                    className="btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

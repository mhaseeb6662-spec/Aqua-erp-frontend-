import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Filter,
  History,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import expenseService from '../../services/expenseService';
import portalService from '../../services/portalService';
import { formatAED } from '../../utils/currency';

const formatCurrency = (amount) => formatAED(Number(amount || 0));

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatUser = (user) => {
  if (!user) return 'System';
  const fullName =
    user.fullName ||
    `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return fullName || user.email || 'Authorized Staff';
};

const STATUS_BADGE = {
  Recorded: 'bg-sky-50 text-sky-700 border-sky-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Void: 'bg-rose-50 text-rose-700 border-rose-200',
};

const ACTION_BADGE = {
  CREATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UPDATED: 'bg-sky-50 text-sky-700 border-sky-200',
  CATEGORY_CHANGED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  AMOUNT_CHANGED: 'bg-amber-50 text-amber-800 border-amber-200',
  VOIDED: 'bg-rose-50 text-rose-700 border-rose-200',
  DELETED: 'bg-slate-200 text-slate-800 border-slate-300',
};

const initialFilters = {
  expenseId: '',
  expenseReference: '',
  category: '',
  branchId: '',
  status: '',
  dateFrom: '',
  dateTo: '',
  minAmount: '',
  maxAmount: '',
};

export default function ExpenseHistory() {
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState('ledger'); // 'ledger' | 'timeline'

  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState([]);
  const [auditTimeline, setAuditTimeline] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 25, totalPages: 1 });

  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);

  // Modal for full expense audit history
  const [selectedExpense, setSelectedExpense] = useState(null);

  useEffect(() => {
    expenseService
      .getCategories({ includeInactive: 'true' })
      .then((res) => setCategories(res.data?.data?.categories || []))
      .catch(() => {});

    portalService
      .getBranches()
      .then((res) => setBranches(res.data?.data || []))
      .catch(() => {});
  }, []);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 25 };
      Object.entries(appliedFilters).forEach(([key, val]) => {
        if (String(val || '').trim() !== '') {
          params[key] = String(val).trim();
        }
      });

      const res = await expenseService.getExpenseHistory(params);
      const data = res.data?.data || {};
      setExpenses(data.expenses || []);
      setAuditTimeline(data.auditTimeline || []);
      setPagination(data.pagination || { total: 0, page: 1, limit: 25, totalPages: 1 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load expense history');
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedFilters(filters);
  };

  const handleResetFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setPage(1);
  };

  const renderAuditChangeSummary = (log) => {
    const changes = log.changes || {};
    if (log.action === 'CATEGORY_CHANGED') {
      return (
        <span className="inline-flex items-center gap-1 text-xs text-slate-700">
          <span className="line-through text-slate-400">{changes.fromCategory || '—'}</span>
          <ArrowRight className="w-3 h-3 text-slate-400" />
          <span className="font-medium text-indigo-700">{changes.toCategory || '—'}</span>
        </span>
      );
    }
    if (log.action === 'AMOUNT_CHANGED') {
      return (
        <span className="inline-flex items-center gap-1 text-xs text-slate-700">
          <span className="line-through text-slate-400">
            {formatCurrency(changes.fromAmount)}
          </span>
          <ArrowRight className="w-3 h-3 text-slate-400" />
          <span className="font-semibold text-amber-800">
            {formatCurrency(changes.toAmount)}
          </span>
        </span>
      );
    }
    if (log.action === 'VOIDED') {
      return (
        <span className="text-xs text-rose-700">
          Reason: {log.reason || 'Voided'}
        </span>
      );
    }
    if (log.action === 'DELETED') {
      return (
        <span className="text-xs text-slate-700">
          Archive Reason: {log.reason || 'Archived / Deleted'}
        </span>
      );
    }
    if (log.action === 'UPDATED' && changes.before && changes.after) {
      const changedKeys = Object.keys(changes.after).filter(
        (k) => String(changes.before[k] ?? '') !== String(changes.after[k] ?? '')
      );
      return (
        <span className="text-xs text-slate-600">
          Updated: {changedKeys.length > 0 ? changedKeys.join(', ') : 'Record updated'}
        </span>
      );
    }
    return <span className="text-xs text-slate-600">{log.reason || 'Recorded in ledger'}</span>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/expenses"
              className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Expenses
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <History className="w-6 h-6 text-primary-600" />
              Complete Expense History & Audit Trail
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Permanent, immutable historical record of all expenses, status transitions, category changes, and amount edits.
            </p>
          </div>

          <Link
            to="/expenses/categories"
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium self-start sm:self-auto"
          >
            Manage Categories
          </Link>
        </div>

        {/* Search & Filter Panel */}
        <form onSubmit={handleApplyFilters} className="card p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <Filter className="w-4 h-4 text-primary-600" />
              Search & History Filters
            </h2>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Expense ID
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filters.expenseId}
                  onChange={(e) => setFilters((p) => ({ ...p, expenseId: e.target.value }))}
                  placeholder="e.g., EXP-0001"
                  className="input-field pl-8 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Expense Reference
              </label>
              <input
                type="text"
                value={filters.expenseReference}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, expenseReference: e.target.value }))
                }
                placeholder="e.g., INV-FUEL-102"
                className="input-field text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Category
              </label>
              <select
                value={filters.category}
                onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
                className="input-field text-sm"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat.label}>
                    {cat.label}
                    {cat.status === 'Inactive' ? ' (Inactive)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Branch
              </label>
              <select
                value={filters.branchId}
                onChange={(e) => setFilters((p) => ({ ...p, branchId: e.target.value }))}
                className="input-field text-sm"
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Status
              </label>
              <select
                value={filters.status}
                onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
                className="input-field text-sm"
              >
                <option value="">All Statuses</option>
                <option value="Recorded">Recorded</option>
                <option value="Paid">Paid</option>
                <option value="Void">Void</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Date From
              </label>
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => setFilters((p) => ({ ...p, dateFrom: e.target.value }))}
                className="input-field text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Date To
              </label>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => setFilters((p) => ({ ...p, dateTo: e.target.value }))}
                className="input-field text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Min Amount
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={filters.minAmount}
                  onChange={(e) => setFilters((p) => ({ ...p, minAmount: e.target.value }))}
                  placeholder="0.00"
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Max Amount
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={filters.maxAmount}
                  onChange={(e) => setFilters((p) => ({ ...p, maxAmount: e.target.value }))}
                  placeholder="Any"
                  className="input-field text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn-primary text-sm px-4 py-2">
              Apply History Filters
            </button>
          </div>
        </form>

        {/* View Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors inline-flex items-center gap-2 ${
              activeTab === 'ledger'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4" />
            Expense History Records ({pagination.total})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors inline-flex items-center gap-2 ${
              activeTab === 'timeline'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-4 h-4" />
            Audit Activity Timeline ({auditTimeline.length})
          </button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="card py-12">
            <Loader />
          </div>
        ) : activeTab === 'ledger' ? (
          <div className="card overflow-hidden">
            {expenses.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <History className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-slate-800">
                  No Expense History Records Found
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Adjust your Expense ID, Reference, Category, Date, Branch, Status, or Amount filters.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold">Expense ID</th>
                        <th className="px-4 py-3 text-left font-semibold">Reference</th>
                        <th className="px-4 py-3 text-left font-semibold">Expense Title</th>
                        <th className="px-4 py-3 text-left font-semibold">Category</th>
                        <th className="px-4 py-3 text-left font-semibold">Expense Date</th>
                        <th className="px-4 py-3 text-right font-semibold">Amount</th>
                        <th className="px-4 py-3 text-left font-semibold">Branch</th>
                        <th className="px-4 py-3 text-left font-semibold">Recorded By</th>
                        <th className="px-4 py-3 text-left font-semibold">Last Updated</th>
                        <th className="px-4 py-3 text-left font-semibold">Status</th>
                        <th className="px-4 py-3 text-right font-semibold">History</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {expenses.map((exp) => (
                        <tr key={exp._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {exp.expenseId}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                            {exp.expenseReference || '—'}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            <Link
                              to={`/expenses/${exp._id}`}
                              className="hover:text-primary-600 hover:underline"
                            >
                              {exp.title}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                            {exp.category}
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {formatDate(exp.expenseDate)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                            {formatCurrency(exp.amount)}
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {exp.branch?.name || 'All / Unassigned'}
                          </td>
                          <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                            {formatUser(exp.recordedBy)}
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {formatDateTime(exp.lastUpdatedDate || exp.updatedAt || exp.createdAt)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                                STATUS_BADGE[exp.status] || 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {exp.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedExpense(exp)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Audit ({exp.changeCount ?? (exp.auditTrail?.length || 0)})
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <span>
                      Page {pagination.page} of {pagination.totalPages} ({pagination.total}{' '}
                      records)
                    </span>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="p-1.5 rounded border border-slate-300 bg-white disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={page >= pagination.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                        className="p-1.5 rounded border border-slate-300 bg-white disabled:opacity-40"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          /* Audit Activity Timeline Tab */
          <div className="card overflow-hidden">
            {auditTimeline.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm text-slate-500">
                  No immutable audit events match the active filter criteria.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Date & Time</th>
                      <th className="px-4 py-3 text-left font-semibold">Expense ID</th>
                      <th className="px-4 py-3 text-left font-semibold">Action</th>
                      <th className="px-4 py-3 text-left font-semibold">Change Details</th>
                      <th className="px-4 py-3 text-left font-semibold">Performed By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {auditTimeline.map((log) => (
                      <tr key={log._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTime(log.performedAt || log.createdAt)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {log.expenseId}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                              ACTION_BADGE[log.action] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3">{renderAuditChangeSummary(log)}</td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                          {formatUser(log.performedBy)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Expense Audit Trail Modal */}
      {selectedExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Audit History — {selectedExpense.expenseId}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedExpense.title} • Current Status: {selectedExpense.status} • Current Amount:{' '}
                  {formatCurrency(selectedExpense.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExpense(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              {(selectedExpense.auditTrail || []).length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  No historical audit entries recorded.
                </p>
              ) : (
                selectedExpense.auditTrail.map((log) => (
                  <div
                    key={log._id}
                    className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                          ACTION_BADGE[log.action] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {log.action}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatDateTime(log.performedAt || log.createdAt)}
                      </span>
                    </div>

                    <div>{renderAuditChangeSummary(log)}</div>

                    <p className="text-xs text-slate-500">
                      Performed by:{' '}
                      <span className="font-medium text-slate-700">
                        {formatUser(log.performedBy)}
                      </span>
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <Link
                to={`/expenses/${selectedExpense._id}`}
                className="text-sm font-medium text-primary-600 hover:text-primary-700"
              >
                Open Full Expense Record
              </Link>
              <button
                type="button"
                onClick={() => setSelectedExpense(null)}
                className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

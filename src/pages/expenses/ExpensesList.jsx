import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  BarChart3,
  Building,
  Calendar,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Eye,
  FileText,
  Filter,
  History,
  Pencil,
  Plus,
  Receipt,
  Search,
  Tag,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import expenseService from '../../services/expenseService';
import portalService from '../../services/portalService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

const STATUS_BADGE = {
  Recorded: 'bg-sky-50 text-sky-700 border border-sky-200',
  Paid: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Void: 'bg-rose-50 text-rose-700 border border-rose-200',
};

function formatDate(val) {
  if (!val) return '—';
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-AE', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatUser(u) {
  if (!u || typeof u !== 'object') return 'System';
  return u.fullName || `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email || 'System';
}

export default function ExpensesList() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('expenses:create');
  const canUpdate = hasPermission('expenses:update');
  const canDelete = hasPermission('expenses:delete');

  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({
    totalExpenses: 0,
    recordedCount: 0,
    paidCount: 0,
    voidCount: 0,
    activeTotalAmount: 0,
    paidTotalAmount: 0,
  });
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(12);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  // Void Modal
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);

  useEffect(() => {
    expenseService
      .getCategories()
      .then((res) => setCategories(res.data?.data?.categories || []))
      .catch(() => {});
    portalService
      .getBranches()
      .then((res) => setBranches(res.data?.data || []))
      .catch(() => {});
  }, []);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await expenseService.getExpenses({
        search: search.trim() || undefined,
        status: statusFilter,
        category: categoryFilter,
        branchId: branchFilter || undefined,
        paymentMethod: paymentMethodFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page,
        limit,
      });
      const data = res.data?.data || {};
      setExpenses(data.expenses || []);
      if (data.summary) setSummary(data.summary);
      setMeta(res.data?.meta || { total: 0, totalPages: 1 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load expenses.');
    } finally {
      setLoading(false);
    }
  }, [
    search,
    statusFilter,
    categoryFilter,
    branchFilter,
    paymentMethodFilter,
    dateFrom,
    dateTo,
    page,
    limit,
  ]);

  useEffect(() => {
    const t = setTimeout(() => loadExpenses(), 200);
    return () => clearTimeout(t);
  }, [loadExpenses]);

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setBranchFilter('');
    setPaymentMethodFilter('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleConfirmVoid = async (e) => {
    e.preventDefault();
    if (!voidTarget || voiding) return;
    if (!voidReason.trim()) {
      toast.error('Please enter a reason for voiding this expense.');
      return;
    }
    setVoiding(true);
    try {
      await expenseService.voidExpense(voidTarget._id, { reason: voidReason.trim() });
      toast.success(`Expense ${voidTarget.expenseId} voided.`);
      setVoidTarget(null);
      setVoidReason('');
      loadExpenses();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not void expense.');
    } finally {
      setVoiding(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ocean-600 mb-1">
              <Receipt className="w-4 h-4" />
              <span>Dedicated Expenses Management Module</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Business Expenses</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Independent system for recording, tracking, and auditing business operational expenses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Link
              to="/expenses/dashboard"
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <BarChart3 className="w-4 h-4 text-primary-600" />
              Dashboard
            </Link>
            <Link
              to="/expenses/reports"
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <FileText className="w-4 h-4 text-primary-600" />
              Reports
            </Link>
            <Link
              to="/expenses/categories"
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Tag className="w-4 h-4" />
              Categories
            </Link>
            <Link
              to="/expenses/history"
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <History className="w-4 h-4" />
              Expense History
            </Link>
            {canCreate && (
              <Link
                to="/expenses/new"
                className="btn-primary inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Expense
              </Link>
            )}
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-5">
            <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
              <span>Total Expense Records</span>
              <Receipt className="w-4 h-4 text-ocean-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">{summary.totalExpenses}</p>
            <p className="text-xs text-slate-500 mt-1">
              {summary.recordedCount} recorded · {summary.paidCount} paid
            </p>
          </div>
          <div className="card p-5">
            <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
              <span>Active Expenses Total</span>
              <DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {formatAED(summary.activeTotalAmount)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Excludes voided entries</p>
          </div>
          <div className="card p-5">
            <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
              <span>Paid Expenses Total</span>
              <DollarSign className="w-4 h-4 text-ocean-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-700 mt-2">
              {formatAED(summary.paidTotalAmount)}
            </p>
            <p className="text-xs text-slate-500 mt-1">{summary.paidCount} settled expenses</p>
          </div>
          <div className="card p-5">
            <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
              <span>Voided Expenses</span>
              <Ban className="w-4 h-4 text-rose-500" />
            </div>
            <p className="text-2xl font-bold text-rose-700 mt-2">{summary.voidCount}</p>
            <p className="text-xs text-slate-500 mt-1">Retained with audit history</p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="card p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search ID, reference, title, description..."
                className="input-field pl-9"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="input-field"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setPage(1);
              }}
              className="input-field"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="input-field"
            >
              <option value="all">All Statuses</option>
              <option value="Recorded">Recorded</option>
              <option value="Paid">Paid</option>
              <option value="Void">Void</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <select
              value={paymentMethodFilter}
              onChange={(e) => {
                setPaymentMethodFilter(e.target.value);
                setPage(1);
              }}
              className="input-field"
            >
              <option value="all">All Payment Methods</option>
              <option value="Cash">Cash</option>
              <option value="Credit Card">Credit Card</option>
              <option value="Debit Card">Debit Card</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Company Card">Company Card</option>
              <option value="Cheque">Cheque</option>
              <option value="Other">Other</option>
            </select>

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

            <button
              type="button"
              onClick={handleResetFilters}
              className="btn-secondary inline-flex items-center justify-center gap-1.5 text-xs"
            >
              <Filter className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        {/* Expenses Listing Table */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-12">
              <Loader label="Loading business expenses..." />
            </div>
          ) : expenses.length === 0 ? (
            <div className="p-12 text-center">
              <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-800">No Expenses Found</h3>
              <p className="text-sm text-slate-500 mt-1">
                {search || statusFilter !== 'all' || categoryFilter !== 'all' || branchFilter
                  ? 'No expenses match your search or filter criteria.'
                  : 'Record your first operational business expense to begin tracking.'}
              </p>
              {canCreate && !search && statusFilter === 'all' && (
                <Link to="/expenses/new" className="btn-primary mt-4 inline-flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Add Expense
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 font-semibold">
                    <tr>
                      <th className="px-3.5 py-3">Expense ID</th>
                      <th className="px-3.5 py-3">Reference</th>
                      <th className="px-3.5 py-3">Date</th>
                      <th className="px-3.5 py-3">Title</th>
                      <th className="px-3.5 py-3">Category</th>
                      <th className="px-3.5 py-3 text-right">Amount</th>
                      <th className="px-3.5 py-3">Payment Method</th>
                      <th className="px-3.5 py-3">Branch</th>
                      <th className="px-3.5 py-3">Description</th>
                      <th className="px-3.5 py-3">Recorded By</th>
                      <th className="px-3.5 py-3">Status</th>
                      <th className="px-3.5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {expenses.map((exp) => (
                      <tr key={exp._id} className="hover:bg-slate-50/80">
                        <td className="px-3.5 py-3 font-mono text-xs font-bold text-ocean-700 whitespace-nowrap">
                          <Link to={`/expenses/${exp._id}`} className="hover:underline">
                            {exp.expenseId}
                          </Link>
                        </td>
                        <td className="px-3.5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {exp.expenseReference || '—'}
                        </td>
                        <td className="px-3.5 py-3 text-xs text-slate-600 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {formatDate(exp.expenseDate)}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 font-medium text-slate-900">{exp.title}</td>
                        <td className="px-3.5 py-3 text-xs text-slate-700 whitespace-nowrap">
                          {exp.category}
                        </td>
                        <td className="px-3.5 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                          {formatAED(exp.amount)}
                        </td>
                        <td className="px-3.5 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {exp.paymentMethod || '—'}
                        </td>
                        <td className="px-3.5 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {exp.branch ? (
                            <span className="inline-flex items-center gap-1">
                              <Building className="w-3 h-3 text-slate-400" />
                              {exp.branch.name}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-xs text-slate-500 max-w-[180px] truncate">
                          {exp.description || '—'}
                        </td>
                        <td className="px-3.5 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {formatUser(exp.recordedBy)}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <span className={`badge ${STATUS_BADGE[exp.status] || ''}`}>
                            {exp.status}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              to={`/expenses/${exp._id}`}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                              title="View Expense Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Link>
                            {canUpdate && exp.status !== 'Void' && (
                              <Link
                                to={`/expenses/${exp._id}/edit`}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                title="Edit Expense"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Link>
                            )}
                            {(canUpdate || canDelete) && exp.status !== 'Void' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setVoidTarget(exp);
                                  setVoidReason('');
                                }}
                                className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                                title="Void Expense"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
                <span>
                  Showing <span className="font-semibold text-slate-700">{expenses.length}</span> of{' '}
                  <span className="font-semibold text-slate-700">{meta.total || 0}</span> expenses
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="btn-secondary px-2 py-1 disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Previous
                  </button>
                  <span>
                    Page {page} of {Math.max(1, meta.totalPages || 1)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= (meta.totalPages || 1)}
                    onClick={() => setPage((p) => p + 1)}
                    className="btn-secondary px-2 py-1 disabled:opacity-40 inline-flex items-center gap-1"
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

      {/* Void Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Void Expense {voidTarget.expenseId}</h2>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmVoid} className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                Voiding <span className="font-bold">{voidTarget.title}</span> ({formatAED(voidTarget.amount)}) marks it as <span className="font-semibold">Void</span> and records an audit entry.
              </p>
              <div>
                <label className="label-field">
                  Reason for Voiding <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="e.g. Duplicate entry or cancelled supplier invoice"
                  className="input-field"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setVoidTarget(null)}
                  className="btn-secondary"
                  disabled={voiding}
                >
                  Cancel
                </button>
                <button type="submit" disabled={voiding} className="btn-danger">
                  {voiding ? 'Voiding...' : 'Confirm Void'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

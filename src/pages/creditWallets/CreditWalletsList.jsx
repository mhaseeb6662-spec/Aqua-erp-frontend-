import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  Filter,
  History,
  Plus,
  PlusCircle,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import creditWalletService from '../../services/creditWalletService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

const WALLET_STATUS_BADGE = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Frozen: 'bg-sky-50 text-sky-700 border border-sky-200',
  Suspended: 'bg-amber-50 text-amber-800 border border-amber-200',
  Closed: 'bg-rose-50 text-rose-700 border border-rose-200',
};

function formatDateDisplay(value, emptyText = '—') {
  if (!value) return emptyText;
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return emptyText;
  return dt.toLocaleDateString('en-AE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function shortId(id) {
  if (!id) return '—';
  const str = String(id);
  return str.length > 10 ? `${str.slice(0, 6)}...${str.slice(-4)}` : str;
}

export default function CreditWalletsList() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('credit-wallets:create');
  const canAddCredit = hasPermission('credit-wallets:add-credit');

  const [wallets, setWallets] = useState([]);
  const [summary, setSummary] = useState({
    totalWallets: 0,
    activeWallets: 0,
    frozenWallets: 0,
    suspendedWallets: 0,
    closedWallets: 0,
    walletsWithBalance: 0,
    totalAvailableCredit: 0,
    totalCreditAdded: 0,
    totalCreditUsed: 0,
  });
  const [loading, setLoading] = useState(true);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [balanceFilter, setBalanceFilter] = useState('all');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [page, setPage] = useState(1);
  const [limit] = useState(12);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  // Create Wallet Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [eligibleStudents, setEligibleStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [customWalletCode, setCustomWalletCode] = useState('');
  const [initialCredit, setInitialCredit] = useState('0');
  const [initialStatus, setInitialStatus] = useState('Active');
  const [walletNotes, setWalletNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadWallets = useCallback(async () => {
    setLoading(true);
    try {
      const [sortBy, sortOrder] = sortOption.split(':');
      const res = await creditWalletService.getWallets({
        search: search.trim() || undefined,
        status: statusFilter,
        balanceFilter,
        sortBy,
        sortOrder,
        page,
        limit,
      });
      const payload = res.data?.data || {};
      setWallets(payload.wallets || []);
      if (payload.summary) setSummary(payload.summary);
      setMeta(res.data?.meta || { total: 0, totalPages: 1 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load student credit wallets.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, balanceFilter, sortOption, page, limit]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadWallets();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadWallets]);

  const loadEligibleStudents = useCallback(async (q = '') => {
    setLoadingStudents(true);
    try {
      const res = await creditWalletService.getEligibleStudents({ search: q.trim() || undefined, limit: 100 });
      setEligibleStudents(res.data?.data?.students || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load eligible students.');
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  useEffect(() => {
    if (!createOpen) return;
    const timer = setTimeout(() => {
      loadEligibleStudents(studentSearch);
    }, 200);
    return () => clearTimeout(timer);
  }, [createOpen, studentSearch, loadEligibleStudents]);

  const openCreateModal = () => {
    setSelectedStudentId('');
    setStudentSearch('');
    setCustomWalletCode('');
    setInitialCredit('0');
    setInitialStatus('Active');
    setWalletNotes('');
    setCreateOpen(true);
  };

  const handleCreateWallet = async (e) => {
    e.preventDefault();
    if (!selectedStudentId) {
      toast.error('Please select a student to create a wallet.');
      return;
    }
    const creditNum = Number(initialCredit || 0);
    if (Number.isNaN(creditNum) || creditNum < 0) {
      toast.error('Initial credit must be 0 or a positive amount.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await creditWalletService.createWallet({
        studentId: selectedStudentId,
        walletCode: customWalletCode.trim() || undefined,
        initialCredit: creditNum,
        status: initialStatus,
        notes: walletNotes.trim(),
      });
      const created = res.data?.data?.wallet;
      toast.success(`Credit wallet ${created?.walletCode || ''} created.`);
      setCreateOpen(false);
      setPage(1);
      loadWallets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create student credit wallet.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setBalanceFilter('all');
    setSortOption('createdAt:desc');
    setPage(1);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ocean-600 mb-1">
              <Wallet className="w-4 h-4" />
              <span>Student Credit Wallet Module</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Student Credit Wallets</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Maintain independent student credit balances, unique wallet references, and credit usage tracking.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Link
              to="/credit-wallets/reports"
              className="btn-secondary inline-flex items-center gap-2"
            >
              <BarChart3 className="w-4 h-4" />
              Reports &amp; Statements
            </Link>
            <Link
              to="/credit-wallets/history"
              className="btn-secondary inline-flex items-center gap-2"
            >
              <History className="w-4 h-4" />
              Transaction History
            </Link>
            {canAddCredit && (
              <>
                <Link
                  to="/credit-wallets/apply-credit"
                  className="btn-secondary inline-flex items-center gap-2 border-ocean-200 text-ocean-700 hover:bg-ocean-50"
                >
                  <CreditCard className="w-4 h-4" />
                  Apply Credit
                </Link>
                <Link
                  to="/credit-wallets/add-credit"
                  className="btn-secondary inline-flex items-center gap-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                >
                  <PlusCircle className="w-4 h-4" />
                  Add Credit
                </Link>
              </>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="btn-primary inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Create Student Wallet
              </button>
            )}
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Wallets
              </span>
              <div className="w-9 h-9 rounded-lg bg-ocean-50 text-ocean-600 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-3">{summary.totalWallets}</p>
            <p className="text-xs text-slate-500 mt-1">
              {summary.activeWallets} active · {summary.walletsWithBalance} with positive credit
            </p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Available Credit Balance
              </span>
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-bold text-emerald-700 mt-3">
              {formatAED(summary.totalAvailableCredit)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Across all active &amp; inactive wallets</p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Credit Added
              </span>
              <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-3">
              {formatAED(summary.totalCreditAdded)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Cumulative student credit deposits</p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Credit Used
              </span>
              <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <TrendingDown className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-3">
              {formatAED(summary.totalCreditUsed)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Cumulative utilized wallet credits</p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="card p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Wallet ID, student name, email, phone..."
                className="input-field pl-9"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="input-field"
                aria-label="Filter by wallet status"
              >
                <option value="all">All Wallet Statuses</option>
                <option value="Active">Active</option>
                <option value="Frozen">Frozen</option>
                <option value="Suspended">Suspended</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={balanceFilter}
                onChange={(e) => {
                  setBalanceFilter(e.target.value);
                  setPage(1);
                }}
                className="input-field"
                aria-label="Filter by balance"
              >
                <option value="all">All Balances</option>
                <option value="with_credit">With Credit (&gt; 0)</option>
                <option value="zero_balance">Zero Balance (0)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setPage(1);
                }}
                className="input-field"
                aria-label="Sort wallets"
              >
                <option value="createdAt:desc">Newest Created</option>
                <option value="availableCredit:desc">Highest Credit</option>
                <option value="totalCreditAdded:desc">Most Credit Added</option>
                <option value="lastTransactionDate:desc">Recent Transaction</option>
                <option value="walletCode:asc">Wallet ID (A-Z)</option>
              </select>
            </div>

            <div className="md:col-span-1 flex justify-end">
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-secondary w-full md:w-auto inline-flex items-center justify-center gap-1.5 text-xs"
                title="Reset filters"
              >
                <Filter className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Wallets Table */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-12">
              <Loader label="Loading student credit wallets..." />
            </div>
          ) : wallets.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Wallet className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-slate-800">No Student Credit Wallets Found</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                {search || statusFilter !== 'all' || balanceFilter !== 'all'
                  ? 'No wallets match your current search or filter criteria.'
                  : 'Create an independent credit wallet for a student to start tracking credit balances.'}
              </p>
              {canCreate && !search && statusFilter === 'all' && balanceFilter === 'all' && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="btn-primary mt-4 inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Create Student Wallet
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold">
                    <tr>
                      <th className="px-4 py-3">Wallet ID</th>
                      <th className="px-4 py-3">Student ID</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3 text-right">Available Credit</th>
                      <th className="px-4 py-3 text-right">Total Credit Added</th>
                      <th className="px-4 py-3 text-right">Total Credit Used</th>
                      <th className="px-4 py-3">Last Transaction Date</th>
                      <th className="px-4 py-3">Wallet Status</th>
                      <th className="px-4 py-3">Created Date</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {wallets.map((w) => (
                      <tr key={w._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 font-mono font-semibold text-ocean-700 whitespace-nowrap">
                          <Link
                            to={`/credit-wallets/${w._id}`}
                            className="hover:underline inline-flex items-center gap-1"
                          >
                            {w.walletCode}
                            <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {w.studentCode ? (
                            <div>
                              <span className="font-semibold text-slate-800">{w.studentCode}</span>
                              <div className="text-[11px] text-slate-400" title={w.studentId}>
                                {shortId(w.studentId)}
                              </div>
                            </div>
                          ) : (
                            <span title={w.studentId}>{shortId(w.studentId)}</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">{w.studentName}</div>
                          {(w.studentEmail || w.studentPhone) && (
                            <div className="text-xs text-slate-500">
                              {w.studentEmail || w.studentPhone}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-semibold text-emerald-700 whitespace-nowrap">
                          {formatAED(w.availableCredit)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-slate-700 whitespace-nowrap">
                          {formatAED(w.totalCreditAdded)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-slate-700 whitespace-nowrap">
                          {formatAED(w.totalCreditUsed)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                          {formatDateDisplay(w.lastTransactionDate, 'No transactions')}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`badge ${WALLET_STATUS_BADGE[w.status] || 'bg-slate-100 text-slate-700'}`}
                          >
                            {w.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {formatDateDisplay(w.createdAt)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canAddCredit && w.status === 'Active' && (
                              <Link
                                to={`/credit-wallets/add-credit?studentId=${w.studentId}&walletId=${w._id}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition-colors"
                              >
                                <PlusCircle className="w-3.5 h-3.5" />
                                Add Credit
                              </Link>
                            )}
                            <Link
                              to={`/credit-wallets/${w._id}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View Wallet
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-4 py-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50">
                <p className="text-xs text-slate-500">
                  Showing <span className="font-semibold text-slate-700">{wallets.length}</span> of{' '}
                  <span className="font-semibold text-slate-700">{meta.total || 0}</span> student wallets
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

      {/* Create Student Wallet Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-ocean-50 text-ocean-600 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Create Student Credit Wallet</h2>
                  <p className="text-xs text-slate-500">
                    Each student may have strictly one unique credit wallet.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateWallet} className="p-6 space-y-4">
              <div>
                <label className="label-field">Search Eligible Students (Without Wallet)</label>
                <div className="relative mb-2">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Filter by student name, email, or phone..."
                    className="input-field pl-9"
                  />
                </div>

                <label className="label-field">
                  Select Student <span className="text-rose-500">*</span>
                </label>
                {loadingStudents ? (
                  <p className="text-xs text-slate-500 py-2">Loading eligible students...</p>
                ) : eligibleStudents.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    No eligible students without a wallet match this search. Existing students with wallets are excluded to prevent duplicates.
                  </div>
                ) : (
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="input-field"
                    required
                  >
                    <option value="">-- Select a student --</option>
                    {eligibleStudents.map((st) => (
                      <option key={st._id} value={st._id}>
                        {st.fullName} {st.studentCode ? `(${st.studentCode})` : ''} · {st.email || st.phone}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label-field">Wallet ID (Optional)</label>
                  <input
                    type="text"
                    value={customWalletCode}
                    onChange={(e) => setCustomWalletCode(e.target.value.toUpperCase())}
                    placeholder="Auto-generated (e.g. WLT-1042)"
                    className="input-field font-mono uppercase"
                    maxLength={40}
                  />
                </div>

                <div>
                  <label className="label-field">Wallet Status</label>
                  <select
                    value={initialStatus}
                    onChange={(e) => setInitialStatus(e.target.value)}
                    className="input-field"
                  >
                    <option value="Active">Active</option>
                    <option value="Frozen">Frozen</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label-field">Initial Credit Balance (AED)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={initialCredit}
                  onChange={(e) => setInitialCredit(e.target.value)}
                  className="input-field"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  If &gt; 0 AED, an opening credit transaction entry will be logged automatically in the wallet ledger.
                </p>
              </div>

              <div>
                <label className="label-field">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={walletNotes}
                  onChange={(e) => setWalletNotes(e.target.value)}
                  placeholder="Optional administrative note for this student wallet..."
                  className="input-field"
                />
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 flex items-start gap-2 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Operates strictly in the independent Student Credit Wallet ledger. Existing student invoices, refunds, and financial records remain untouched.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="btn-secondary"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary inline-flex items-center gap-1.5"
                  disabled={submitting || !selectedStudentId}
                >
                  <UserCheck className="w-4 h-4" />
                  {submitting ? 'Creating Wallet...' : 'Create Wallet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

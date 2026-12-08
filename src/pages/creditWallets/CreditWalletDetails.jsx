import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Mail,
  Paperclip,
  Phone,
  PlusCircle,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  User,
  Wallet,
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

const TXN_TYPE_BADGE = {
  CREDIT_ADDED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  CREDIT_USED: 'bg-amber-50 text-amber-800 border border-amber-200',
  ADJUSTMENT: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
};

function formatDateTime(value, fallback = '—') {
  if (!value) return fallback;
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return fallback;
  return dt.toLocaleString('en-AE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CreditWalletDetails() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const canUpdate = hasPermission('credit-wallets:update');
  const canAddCredit = hasPermission('credit-wallets:add-credit');

  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Status edit state
  const [selectedStatus, setSelectedStatus] = useState('Active');
  const [statusNotes, setStatusNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const loadWalletDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await creditWalletService.getWallet(id);
      const data = res.data?.data || {};
      setWallet(data.wallet || null);
      setTransactions(data.transactions || []);
      if (data.wallet) {
        setSelectedStatus(data.wallet.status || 'Active');
        setStatusNotes(data.wallet.notes || '');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load student credit wallet details.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadWalletDetail();
  }, [loadWalletDetail]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!wallet) return;
    setSavingStatus(true);
    try {
      const res = await creditWalletService.updateWalletStatus(wallet._id, {
        status: selectedStatus,
        notes: statusNotes,
      });
      setWallet(res.data?.data?.wallet || wallet);
      toast.success('Wallet status updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update wallet status.');
    } finally {
      setSavingStatus(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-12">
          <Loader label="Loading student credit wallet..." />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !wallet) {
    return (
      <DashboardLayout>
        <div className="card p-10 text-center max-w-lg mx-auto mt-8">
          <Wallet className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">Credit Wallet Not Found</h2>
          <p className="text-sm text-slate-500 mt-1">{error || 'Unable to locate this wallet.'}</p>
          <Link to="/credit-wallets" className="btn-secondary mt-5 inline-flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back to Credit Wallets
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <Link
              to="/credit-wallets"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-ocean-600"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Credit Wallets
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 font-mono">{wallet.walletCode}</h1>
              <span
                className={`badge ${WALLET_STATUS_BADGE[wallet.status] || 'bg-slate-100 text-slate-700'}`}
              >
                {wallet.status}
              </span>
            </div>
            <p className="text-sm text-slate-500">
              Independent credit wallet for <span className="font-medium text-slate-800">{wallet.studentName}</span> · Created {formatDateTime(wallet.createdAt)}
            </p>
          </div>
          {canAddCredit && wallet.status === 'Active' && (
            <Link
              to={`/credit-wallets/add-credit?studentId=${wallet.studentId}&walletId=${wallet._id}`}
              className="btn-primary inline-flex items-center gap-2 self-start sm:self-auto"
            >
              <PlusCircle className="w-4 h-4" />
              Add Credit to Wallet
            </Link>
          )}
        </div>

        {/* Balance Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-5 border-l-4 border-l-emerald-500">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Available Credit</span>
              <Wallet className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-700 mt-2">
              {formatAED(wallet.availableCredit)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Current usable balance</p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Total Credit Added</span>
              <TrendingUp className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {formatAED(wallet.totalCreditAdded)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Total credit received</p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Total Credit Used</span>
              <TrendingDown className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {formatAED(wallet.totalCreditUsed)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Total credit utilized</p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Last Transaction Date</span>
              <Clock className="w-4 h-4 text-slate-500" />
            </div>
            <p className="text-base font-bold text-slate-900 mt-3">
              {formatDateTime(wallet.lastTransactionDate, 'No transactions yet')}
            </p>
            <p className="text-xs text-slate-500 mt-1">Wallet ID: {wallet.walletCode}</p>
          </div>
        </div>

        {/* Details & Status Management */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card p-6 lg:col-span-2 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <User className="w-4 h-4 text-ocean-600" />
              Student &amp; Wallet Reference Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500 uppercase font-semibold">Wallet ID</div>
                <div className="font-mono font-bold text-slate-900 mt-1">{wallet.walletCode}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500 uppercase font-semibold">Student ID</div>
                <div className="font-mono font-semibold text-slate-900 mt-1 break-all">
                  {wallet.studentCode ? `${wallet.studentCode} (${wallet.studentId})` : wallet.studentId}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500 uppercase font-semibold">Student Name</div>
                <div className="font-semibold text-slate-900 mt-1">{wallet.studentName}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500 uppercase font-semibold">Contact Info</div>
                <div className="mt-1 space-y-0.5 text-slate-700 text-xs">
                  {wallet.studentEmail && (
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{wallet.studentEmail}</span>
                    </div>
                  )}
                  {wallet.studentPhone && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{wallet.studentPhone}</span>
                    </div>
                  )}
                  {!wallet.studentEmail && !wallet.studentPhone && <span>—</span>}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500 uppercase font-semibold">Wallet Creation Date</div>
                <div className="font-medium text-slate-900 mt-1 inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {formatDateTime(wallet.createdAt)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500 uppercase font-semibold">Created By</div>
                <div className="font-medium text-slate-900 mt-1">
                  {wallet.createdBy
                    ? `${wallet.createdBy.firstName || ''} ${wallet.createdBy.lastName || ''}`.trim() ||
                      wallet.createdBy.email
                    : 'System'}
                </div>
              </div>
            </div>

            {wallet.notes && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-sm">
                <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Wallet Notes</div>
                <p className="text-slate-700">{wallet.notes}</p>
              </div>
            )}
          </div>

          {/* Wallet Status Control */}
          <div className="card p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-ocean-600" />
              Wallet Status Control
            </h2>
            {canUpdate ? (
              <form onSubmit={handleUpdateStatus} className="space-y-3">
                <div>
                  <label className="label-field">Wallet Status</label>
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="input-field"
                  >
                    <option value="Active">Active</option>
                    <option value="Frozen">Frozen</option>
                    <option value="Suspended">Suspended</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="label-field">Administrative Notes</label>
                  <textarea
                    rows={3}
                    value={statusNotes}
                    onChange={(e) => setStatusNotes(e.target.value)}
                    placeholder="Reason for status update or wallet notes..."
                    className="input-field"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingStatus}
                  className="btn-primary w-full inline-flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {savingStatus ? 'Saving Status...' : 'Update Wallet Status'}
                </button>
              </form>
            ) : (
              <div className="text-sm text-slate-600 space-y-2">
                <p>
                  Current Status:{' '}
                  <span className={`badge ${WALLET_STATUS_BADGE[wallet.status] || ''}`}>
                    {wallet.status}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  You have read-only access to this student credit wallet.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Wallet Transaction History Ledger */}
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-ocean-600" />
                Wallet Credit Ledger
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Audit trail of credit wallet activity recorded in the isolated credit wallet ledger.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {transactions.length} record{transactions.length === 1 ? '' : 's'}
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No credit wallet transactions have been recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Transaction ID</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Balance Before</th>
                    <th className="px-4 py-3 text-right">Balance After</th>
                    <th className="px-4 py-3">Reference, Reason &amp; Notes</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Recorded By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((txn) => (
                    <tr key={txn._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ocean-700 whitespace-nowrap">
                        <Link
                          to={`/credit-wallets/transactions/${txn._id}`}
                          className="hover:underline"
                        >
                          {txn.transactionId || txn.transactionCode}
                        </Link>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`badge ${TXN_TYPE_BADGE[txn.type] || 'bg-slate-100 text-slate-700'}`}>
                          {txn.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                        {formatAED(txn.amount)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600 whitespace-nowrap">
                        {formatAED(txn.balanceBefore)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-emerald-700 whitespace-nowrap">
                        {formatAED(txn.balanceAfter)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-mono font-semibold text-slate-800">
                          {txn.referenceNumber || txn.reference || '—'}
                        </div>
                        {txn.reason && (
                          <div className="text-xs font-medium text-ocean-700 mt-0.5">{txn.reason}</div>
                        )}
                        {(txn.description || txn.notes) && (
                          <div className="text-xs text-slate-500 mt-0.5">{txn.description || txn.notes}</div>
                        )}
                        {txn.supportingDocument &&
                          (txn.supportingDocument.dataUrl || txn.supportingDocument.fileUrl) && (
                            <a
                              href={txn.supportingDocument.dataUrl || txn.supportingDocument.fileUrl}
                              download={txn.supportingDocument.fileName || 'supporting-document'}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-ocean-600 hover:underline mt-1"
                            >
                              <Paperclip className="w-3 h-3" />
                              {txn.supportingDocument.fileName || 'Supporting Document'}
                            </a>
                          )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(txn.transactionDate || txn.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {txn.performedBy
                          ? `${txn.performedBy.firstName || ''} ${txn.performedBy.lastName || ''}`.trim() ||
                            txn.performedBy.email
                          : 'System'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

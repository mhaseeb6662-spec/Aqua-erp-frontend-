import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  FileText,
  History,
  Paperclip,
  RotateCcw,
  ShieldCheck,
  User,
  Wallet,
  X,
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
    second: '2-digit',
  });
}

export default function CreditTransactionDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canReverse =
    hasPermission('credit-wallets:add-credit') || hasPermission('credit-wallets:update');

  const [transaction, setTransaction] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [auditTrail, setAuditTrail] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Reversal Modal
  const [reverseOpen, setReverseOpen] = useState(false);
  const [revReason, setRevReason] = useState('Permitted Transaction Reversal');
  const [revDescription, setRevDescription] = useState('');
  const [revRef, setRevRef] = useState('');
  const [reversing, setReversing] = useState(false);

  const loadTransaction = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await creditWalletService.getCreditTransaction(id);
      const payload = res.data?.data || {};
      setTransaction(payload.transaction || null);
      setWallet(payload.wallet || null);
      setAuditTrail(payload.auditTrail || []);
      if (payload.transaction?.referenceNumber) {
        setRevRef(`REV-${payload.transaction.referenceNumber}`);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load transaction details.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTransaction();
  }, [loadTransaction]);

  const handleConfirmReversal = async (e) => {
    e.preventDefault();
    if (!transaction || reversing) return;
    setReversing(true);
    try {
      const res = await creditWalletService.reverseCreditTransaction(transaction._id, {
        reason: revReason.trim(),
        description: revDescription.trim(),
        referenceNumber: revRef.trim() || undefined,
      });
      const revTxn = res.data?.data?.reversalTransaction;
      toast.success(`Reversal ${revTxn?.transactionId || ''} posted.`);
      setReverseOpen(false);
      await loadTransaction();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not post reversal transaction.');
    } finally {
      setReversing(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-12">
          <Loader label="Loading transaction audit details..." />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !transaction) {
    return (
      <DashboardLayout>
        <div className="card p-10 text-center max-w-lg mx-auto mt-8">
          <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">Transaction Not Found</h2>
          <p className="text-sm text-slate-500 mt-1">{error || 'Unable to locate this entry.'}</p>
          <Link to="/credit-wallets/history" className="btn-secondary mt-5 inline-flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back to Credit History
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const eligibleForReversal =
    canReverse &&
    transaction.sourceTable === 'credit_transactions' &&
    transaction.transactionType !== 'REVERSAL' &&
    transaction.transactionStatus === 'POSTED';

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/credit-wallets/history"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-ocean-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Credit Transaction History
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold font-mono text-slate-900">
                {transaction.transactionId}
              </h1>
              <span className={`badge ${TYPE_BADGE[transaction.transactionType] || ''}`}>
                {transaction.transactionType}
              </span>
              <span className={`badge ${STATUS_BADGE[transaction.transactionStatus] || ''}`}>
                {transaction.transactionStatus}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Posted {formatDateTime(transaction.createdAt)} by{' '}
              <span className="font-medium text-slate-800">{transaction.createdByName}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Link
              to={`/credit-wallets/${transaction.walletId}`}
              className="btn-secondary inline-flex items-center gap-1.5 text-xs"
            >
              <Wallet className="w-4 h-4" />
              Open Wallet {transaction.walletCode}
            </Link>
            {eligibleForReversal && (
              <button
                type="button"
                onClick={() => setReverseOpen(true)}
                className="btn-danger inline-flex items-center gap-1.5 text-xs"
              >
                <RotateCcw className="w-4 h-4" />
                Post Reversal Entry
              </button>
            )}
          </div>
        </div>

        {/* Reversal Alert Banner (if reversed or reversal) */}
        {transaction.reversalInfo && (
          <div className="card p-4 bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-rose-900">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">This posted transaction has been reversed</p>
                <p className="text-xs text-rose-800 mt-0.5">
                  Reversal entry{' '}
                  <span className="font-mono font-semibold">
                    {transaction.reversalInfo.transactionId}
                  </span>{' '}
                  (Ref: {transaction.reversalInfo.referenceNumber}) posted on{' '}
                  {formatDateTime(transaction.reversalInfo.createdAt)} by{' '}
                  {transaction.reversalInfo.createdByName}. Original record remains preserved.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                navigate(`/credit-wallets/transactions/${transaction.reversalInfo._id}`)
              }
              className="btn-secondary text-xs shrink-0"
            >
              View Reversal Entry
            </button>
          </div>
        )}

        {transaction.transactionType === 'REVERSAL' && transaction.reversedTransaction && (
          <div className="card p-4 bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-sm text-indigo-900">
              <p className="font-bold">Reversal Entry Linked to Original Transaction</p>
              <p className="text-xs text-indigo-800 mt-0.5">
                Reverses{' '}
                <span className="font-mono font-semibold">
                  {transaction.reversedTransaction.transactionId}
                </span>{' '}
                (Original Reference: {transaction.originalReferenceNumber})
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                navigate(`/credit-wallets/transactions/${transaction.reversedTransaction._id}`)
              }
              className="btn-secondary text-xs shrink-0"
            >
              View Original Transaction
            </button>
          </div>
        )}

        {/* Balance Impact Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-5">
            <div className="text-xs font-semibold uppercase text-slate-500">Previous Balance</div>
            <div className="text-2xl font-bold text-slate-700 mt-2">
              {formatAED(transaction.previousBalance)}
            </div>
            <div className="text-xs text-slate-400 mt-1">Before this entry</div>
          </div>

          <div className="card p-5">
            <div className="text-xs font-semibold uppercase text-slate-500">
              Transaction Amount ({transaction.creditAdded > 0 ? 'Credit Added' : 'Credit Used / Debited'})
            </div>
            <div
              className={`text-2xl font-bold mt-2 ${
                transaction.creditAdded > 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {transaction.creditAdded > 0
                ? `+ ${formatAED(transaction.creditAmount)}`
                : `- ${formatAED(transaction.creditAmount)}`}
            </div>
            <div className="text-xs text-slate-500 mt-1">{transaction.transactionType}</div>
          </div>

          <div className="card p-5 border-l-4 border-l-ocean-600">
            <div className="text-xs font-semibold uppercase text-slate-500">Updated Balance</div>
            <div className="text-2xl font-bold text-slate-900 mt-2">
              {formatAED(transaction.newBalance)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Current live wallet balance: {formatAED(wallet?.availableCredit)}
            </div>
          </div>
        </div>

        {/* Full Transaction Details */}
        <div className="card p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-ocean-600" />
            Full Transaction &amp; Audit Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Transaction ID</div>
              <div className="font-mono font-bold text-slate-900 mt-1">
                {transaction.transactionId}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">
                Original Reference Number
              </div>
              <div className="font-mono font-bold text-slate-900 mt-1">
                {transaction.originalReferenceNumber || transaction.referenceNumber}
              </div>
              {transaction.referenceNumber !== transaction.originalReferenceNumber && (
                <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                  Entry Ref: {transaction.referenceNumber}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Wallet ID</div>
              <div className="font-mono font-bold text-ocean-700 mt-1">
                <Link to={`/credit-wallets/${transaction.walletId}`} className="hover:underline">
                  {transaction.walletCode}
                </Link>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Student Name</div>
              <div className="font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                {transaction.studentName}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                {transaction.studentCode || transaction.studentId}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Credit Reason</div>
              <div className="font-semibold text-slate-900 mt-1">
                {transaction.reason || '—'}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Created By</div>
              <div className="font-semibold text-slate-900 mt-1">{transaction.createdByName}</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">
                Transaction Date &amp; Time
              </div>
              <div className="font-medium text-slate-900 mt-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {formatDateTime(transaction.transactionDate)}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">
                Ledger Recorded Timestamp
              </div>
              <div className="font-medium text-slate-900 mt-1">
                {formatDateTime(transaction.createdAt)}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">
                Supporting Document
              </div>
              {transaction.supportingDocument &&
              (transaction.supportingDocument.dataUrl || transaction.supportingDocument.fileUrl) ? (
                <a
                  href={
                    transaction.supportingDocument.dataUrl ||
                    transaction.supportingDocument.fileUrl
                  }
                  download={transaction.supportingDocument.fileName || 'supporting-document'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-ocean-600 hover:underline mt-1"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  {transaction.supportingDocument.fileName || 'Open Supporting Document'}
                </a>
              ) : (
                <div className="text-slate-500 text-xs mt-1">No document attached</div>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm">
            <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Description</div>
            <p className="text-slate-700">
              {transaction.description || 'No description provided.'}
            </p>
          </div>
        </div>

        {/* Traceable Wallet Running Audit Trail */}
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-ocean-600" />
                Traceable Wallet Audit Trail ({transaction.walletCode})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Complete chronological sequence tracing every movement from opening balance to current wallet balance ({formatAED(wallet?.availableCredit)}).
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <ShieldCheck className="w-4 h-4" />
              {auditTrail.length} Ledger Entries
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 font-semibold">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3 text-right">Prev Balance</th>
                  <th className="px-4 py-3 text-right">Change</th>
                  <th className="px-4 py-3 text-right">New Balance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditTrail.map((row) => {
                  const isCurrent = row._id === transaction._id;
                  return (
                    <tr
                      key={row._id}
                      className={isCurrent ? 'bg-ocean-50/70 font-semibold' : 'hover:bg-slate-50'}
                    >
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {formatDateTime(row.transactionDate || row.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-ocean-700 whitespace-nowrap">
                        <Link
                          to={`/credit-wallets/transactions/${row._id}`}
                          className="hover:underline"
                        >
                          {row.transactionId}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className={`badge ${TYPE_BADGE[row.transactionType] || ''}`}>
                          {row.transactionType}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                        {row.referenceNumber}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-600 whitespace-nowrap">
                        {formatAED(row.previousBalance)}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right whitespace-nowrap ${
                          row.creditAdded > 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {row.creditAdded > 0
                          ? `+ ${formatAED(row.creditAdded)}`
                          : `- ${formatAED(row.creditUsed)}`}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap">
                        {formatAED(row.newBalance)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className={`badge ${STATUS_BADGE[row.transactionStatus] || ''}`}>
                          {row.transactionStatus}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {row.createdByName}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Permitted Reversal Modal */}
      {reverseOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-rose-600" />
                <h2 className="text-lg font-bold text-slate-900">Post Reversal Entry</h2>
              </div>
              <button
                type="button"
                onClick={() => setReverseOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmReversal} className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Original transaction <span className="font-mono font-bold">{transaction.transactionId}</span> ({formatAED(transaction.creditAmount)}) will NOT be deleted or overwritten. A separate immutable <span className="font-semibold">REVERSAL</span> entry will be posted to preserve full audit integrity.
              </div>

              <div>
                <label className="label-field">Reversal Reference Number</label>
                <input
                  type="text"
                  value={revRef}
                  onChange={(e) => setRevRef(e.target.value.toUpperCase())}
                  className="input-field font-mono uppercase"
                  required
                />
              </div>

              <div>
                <label className="label-field">
                  Reversal Reason <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={revReason}
                  onChange={(e) => setRevReason(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="label-field">Audit Description</label>
                <textarea
                  rows={2}
                  value={revDescription}
                  onChange={(e) => setRevDescription(e.target.value)}
                  placeholder="Optional explanation for posting this reversal..."
                  className="input-field"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReverseOpen(false)}
                  className="btn-secondary"
                  disabled={reversing}
                >
                  Cancel
                </button>
                <button type="submit" disabled={reversing} className="btn-danger">
                  {reversing ? 'Posting Reversal...' : 'Confirm Reversal Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

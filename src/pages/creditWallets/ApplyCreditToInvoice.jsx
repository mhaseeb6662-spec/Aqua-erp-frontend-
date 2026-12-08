import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileText,
  History,
  RotateCcw,
  Search,
  ShieldCheck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import creditWalletService from '../../services/creditWalletService';
import customerService from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';
import TransactionReferenceLink from '../../components/finance/TransactionReferenceLink';

function toCents(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function fromCents(cents) {
  return Math.round(Number(cents) || 0) / 100;
}

function makeIdempotencyKey() {
  return `APP-IDEM-${Date.now()}-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

export default function ApplyCreditToInvoice() {
  const [searchParams] = useSearchParams();
  const { hasPermission } = useAuth();
  const canApply =
    hasPermission('credit-wallets:add-credit') || hasPermission('credit-wallets:update');

  const initialStudentId = searchParams.get('studentId') || '';

  const [studentSearch, setStudentSearch] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId);

  const [contextData, setContextData] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);
  const [contextError, setContextError] = useState('');

  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [appliedCreditInput, setAppliedCreditInput] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [applications, setApplications] = useState([]);
  const [loadingApps, setLoadingApps] = useState(true);
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('Credit Application Reversed');
  const [reversing, setReversing] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoadingApps(true);
    try {
      const res = await creditWalletService.listCreditApplications({ limit: 30 });
      setApplications(res.data?.data?.applications || []);
    } catch {
      // ignore transient error
    } finally {
      setLoadingApps(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await customerService.getCustomers({
          search: studentSearch.trim() || undefined,
          limit: 50,
        });
        setStudents(res.data?.data || []);
      } catch {
        // ignore
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [studentSearch]);

  const loadStudentContext = useCallback(async (studentId) => {
    if (!studentId) {
      setContextData(null);
      setContextError('');
      return;
    }
    setLoadingContext(true);
    setContextError('');
    try {
      const res = await creditWalletService.getStudentCreditContext(studentId);
      const data = res.data?.data || null;
      setContextData(data);
      setSelectedInvoiceId((prev) => {
        const stillExists = data?.eligibleInvoices?.some((i) => i._id === prev);
        return stillExists ? prev : data?.eligibleInvoices?.[0]?._id || '';
      });
    } catch (err) {
      setContextData(null);
      setContextError(err.response?.data?.message || 'Failed to load student wallet context.');
    } finally {
      setLoadingContext(false);
    }
  }, []);

  useEffect(() => {
    loadStudentContext(selectedStudentId);
  }, [selectedStudentId, loadStudentContext]);

  const wallet = contextData?.wallet || null;
  const eligibleInvoices = contextData?.eligibleInvoices || [];
  const selectedInvoice = useMemo(
    () => eligibleInvoices.find((i) => i._id === selectedInvoiceId) || null,
    [eligibleInvoices, selectedInvoiceId]
  );

  const appliedCents = useMemo(() => {
    const num = Number(appliedCreditInput);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return toCents(num);
  }, [appliedCreditInput]);

  const maxApplicableCents = useMemo(() => {
    if (!wallet || !selectedInvoice) return 0;
    return Math.min(
      toCents(wallet.availableCredit),
      toCents(selectedInvoice.eligibleRemainingAmount)
    );
  }, [wallet, selectedInvoice]);

  const remainingInvoiceAmount = useMemo(() => {
    if (!selectedInvoice) return 0;
    return Math.max(0, fromCents(toCents(selectedInvoice.eligibleRemainingAmount) - appliedCents));
  }, [selectedInvoice, appliedCents]);

  const remainingWalletBalance = useMemo(() => {
    if (!wallet) return 0;
    return Math.max(0, fromCents(toCents(wallet.availableCredit) - appliedCents));
  }, [wallet, appliedCents]);

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!wallet || wallet.status !== 'Active') {
      toast.error('Student must have an Active credit wallet.');
      return;
    }
    if (!selectedInvoice) {
      toast.error('Please select an eligible invoice.');
      return;
    }
    if (appliedCents <= 0) {
      toast.error('Credit amount to apply must be greater than zero.');
      return;
    }
    if (appliedCents > toCents(wallet.availableCredit)) {
      toast.error('Applied credit cannot exceed available wallet balance.');
      return;
    }
    if (appliedCents > toCents(selectedInvoice.eligibleRemainingAmount)) {
      toast.error('Applied credit cannot exceed the remaining eligible invoice amount.');
      return;
    }
    setReviewOpen(true);
  };

  const handleConfirmApply = async () => {
    if (submitting || !wallet || !selectedInvoice) return;
    setSubmitting(true);
    try {
      const res = await creditWalletService.applyCreditToInvoice({
        studentId: selectedStudentId,
        invoiceId: selectedInvoice._id,
        appliedCredit: fromCents(appliedCents),
        notes: notes.trim(),
        idempotencyKey,
      });
      const app = res.data?.data?.application;
      toast.success(
        `Applied ${formatAED(fromCents(appliedCents))} credit (${app?.applicationId || ''}).`
      );
      setReviewOpen(false);
      setAppliedCreditInput('');
      setNotes('');
      setIdempotencyKey(makeIdempotencyKey());
      await Promise.all([loadStudentContext(selectedStudentId), loadApplications()]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to apply wallet credit.');
      setReviewOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverseApplication = async (e) => {
    e.preventDefault();
    if (!reverseTarget || reversing) return;
    setReversing(true);
    try {
      await creditWalletService.reverseCreditApplication(reverseTarget._id, {
        reason: reverseReason.trim(),
      });
      toast.success(`Reversed ${reverseTarget.applicationId} and restored wallet balance.`);
      setReverseTarget(null);
      await Promise.all([
        selectedStudentId ? loadStudentContext(selectedStudentId) : Promise.resolve(),
        loadApplications(),
      ]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not reverse credit application.');
    } finally {
      setReversing(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6">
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
              <CreditCard className="w-6 h-6 text-ocean-600" />
              <h1 className="text-2xl font-bold text-slate-900">Apply Student Credit to Invoice</h1>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Apply available Credit Wallet balance to eligible student invoices with atomic balance deduction and traceable audit logs.
            </p>
          </div>
          <Link to="/credit-wallets/history" className="btn-secondary inline-flex items-center gap-2 self-start">
            <History className="w-4 h-4" />
            Credit History
          </Link>
        </div>

        {/* Student Selection & Context */}
        <div className="card p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <User className="w-4 h-4 text-ocean-600" />
            1. Select Student &amp; Retrieve Credit Wallet
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student by name, email, phone..."
                className="input-field pl-9"
              />
            </div>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="input-field"
            >
              <option value="">-- Select student --</option>
              {students.map((st) => (
                <option key={st._id} value={st._id}>
                  {st.fullName} · {st.email || st.phone}
                </option>
              ))}
            </select>
          </div>

          {loadingContext ? (
            <Loader label="Loading wallet & eligible invoices..." />
          ) : contextError ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
              {contextError}
            </div>
          ) : contextData ? (
            <div className="space-y-4 pt-2">
              {!wallet ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-sm text-amber-900">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>This student does not have a Credit Wallet yet.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs uppercase font-semibold text-slate-500">Wallet ID</div>
                    <div className="font-mono text-base font-bold text-ocean-700 mt-1">
                      <Link to={`/credit-wallets/${wallet._id}`} className="hover:underline">
                        {wallet.walletCode}
                      </Link>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">Status: {wallet.status}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-xs uppercase font-semibold text-emerald-700">
                      Available Student Credit
                    </div>
                    <div className="text-2xl font-bold text-emerald-800 mt-1">
                      {formatAED(wallet.availableCredit)}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs uppercase font-semibold text-slate-500">
                      Eligible Open Invoices
                    </div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">
                      {eligibleInvoices.length}
                    </div>
                  </div>
                </div>
              )}

              {/* Authorized recent wallet transaction history preview */}
              {contextData.recentTransactions?.length > 0 && (
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    Recent Student Credit Transactions
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="px-3 py-2">Transaction ID</th>
                          <th className="px-3 py-2">Type</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                          <th className="px-3 py-2 text-right">New Balance</th>
                          <th className="px-3 py-2">Reference</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {contextData.recentTransactions.slice(0, 5).map((t) => (
                          <tr key={t._id}>
                            <td className="px-3 py-2 font-mono font-semibold text-ocean-700">
                              {t.transactionId}
                            </td>
                            <td className="px-3 py-2">{t.transactionType}</td>
                            <td className="px-3 py-2 text-right font-semibold">
                              {t.creditAdded > 0
                                ? `+ ${formatAED(t.creditAdded)}`
                                : `- ${formatAED(t.creditUsed)}`}
                            </td>
                            <td className="px-3 py-2 text-right">{formatAED(t.newBalance)}</td>
                            <td className="px-3 py-2 font-mono text-slate-600">
                              {t.referenceNumber}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Apply Credit Form */}
        {wallet && (
          <form onSubmit={handleReviewSubmit} className="card p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-ocean-600" />
              2. Apply Credit to Eligible Invoice
            </h2>

            {eligibleInvoices.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600">
                No eligible invoices with remaining balance found for this student.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="label-field">Select Student Invoice</label>
                    <select
                      value={selectedInvoiceId}
                      onChange={(e) => setSelectedInvoiceId(e.target.value)}
                      className="input-field"
                      required
                    >
                      {eligibleInvoices.map((inv) => (
                        <option key={inv._id} value={inv._id}>
                          {inv.invoiceNumber} · Original {formatAED(inv.originalInvoiceAmount)} ·
                          Eligible {formatAED(inv.eligibleRemainingAmount)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label-field">Credit Amount to Apply (AED)</label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        max={fromCents(maxApplicableCents)}
                        value={appliedCreditInput}
                        onChange={(e) => setAppliedCreditInput(e.target.value)}
                        placeholder="e.g. 200.00"
                        className="input-field font-semibold"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setAppliedCreditInput(fromCents(maxApplicableCents).toFixed(2))}
                        className="btn-secondary text-xs shrink-0"
                        disabled={maxApplicableCents <= 0}
                      >
                        Apply Max
                      </button>
                    </div>
                  </div>
                </div>

                {selectedInvoice && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Original Invoice Amount
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-1">
                        {formatAED(selectedInvoice.originalInvoiceAmount)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Eligible Invoice Balance
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-1">
                        {formatAED(selectedInvoice.eligibleRemainingAmount)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-[11px] uppercase font-semibold text-emerald-700">
                        Available Wallet Credit
                      </div>
                      <div className="text-base font-bold text-emerald-800 mt-1">
                        {formatAED(wallet.availableCredit)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                      <div className="text-[11px] uppercase font-semibold text-amber-800">
                        Remaining Invoice Amount
                      </div>
                      <div className="text-base font-bold text-amber-900 mt-1">
                        {formatAED(remainingInvoiceAmount)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-ocean-50 border border-ocean-200">
                      <div className="text-[11px] uppercase font-semibold text-ocean-700">
                        Remaining Wallet Balance
                      </div>
                      <div className="text-base font-bold text-ocean-800 mt-1">
                        {formatAED(remainingWalletBalance)}
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="label-field">Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional credit application notes..."
                    className="input-field"
                  />
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Atomic Deduction &amp; Safety: Original invoice totals and payment tables remain untouched. Wallet credit is deducted atomically with concurrency checks to prevent double deductions or negative balances.
                  </span>
                </div>

                {canApply && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={wallet.status !== 'Active' || appliedCents <= 0}
                      className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Review &amp; Apply Credit
                    </button>
                  </div>
                )}
              </>
            )}
          </form>
        )}

        {/* Recent Credit Applications Table */}
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-ocean-600" />
              Credit Application Records
            </h2>
          </div>
          {loadingApps ? (
            <div className="p-8">
              <Loader label="Loading credit applications..." />
            </div>
          ) : applications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No credit applications recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Application ID</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Wallet ID</th>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3 text-right">Applied Credit</th>
                    <th className="px-4 py-3 text-right">Remaining Invoice</th>
                    <th className="px-4 py-3 text-right">New Wallet Bal</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {applications.map((a) => (
                    <tr key={a._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-ocean-700">
                        {a.applicationId}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-800">
                        {a.student?.fullName || 'Student'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{a.walletCode}</td>
                      <td className="px-4 py-3 text-xs">
                        <TransactionReferenceLink
                          type="invoice"
                          value={a.invoiceNumber}
                          targetId={a.invoice?._id || a.invoice}
                        />
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-rose-700">
                        - {formatAED(a.appliedCredit)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs">
                        {formatAED(a.remainingInvoiceAmount)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold text-emerald-700">
                        {formatAED(a.newWalletBalance)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`badge ${
                            a.status === 'APPLIED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canApply && a.status === 'APPLIED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReverseTarget(a);
                              setReverseReason('Credit Application Cancelled / Reversed');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reverse
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Confirm Apply Credit Modal */}
      {reviewOpen && wallet && selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Confirm Credit Deduction</h2>
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Invoice</span>
                  <span className="font-mono font-bold">{selectedInvoice.invoiceNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Original Invoice Amount</span>
                  <span className="font-semibold">{formatAED(selectedInvoice.originalInvoiceAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Credit Amount to Apply</span>
                  <span className="font-bold text-rose-700">- {formatAED(fromCents(appliedCents))}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200">
                  <span className="text-slate-700 font-semibold">Remaining Invoice Amount</span>
                  <span className="font-bold text-slate-900">{formatAED(remainingInvoiceAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700 font-semibold">Remaining Wallet Balance</span>
                  <span className="font-bold text-emerald-700">{formatAED(remainingWalletBalance)}</span>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewOpen(false)}
                  className="btn-secondary"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmApply}
                  disabled={submitting}
                  className="btn-primary"
                >
                  {submitting ? 'Deducting Credit...' : 'Confirm & Deduct Credit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reverse Credit Application Modal */}
      {reverseTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Reverse Credit Application</h2>
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReverseApplication} className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                Restore <span className="font-bold">{formatAED(reverseTarget.appliedCredit)}</span> back to wallet{' '}
                <span className="font-mono font-bold">{reverseTarget.walletCode}</span> from application{' '}
                <span className="font-mono font-bold">{reverseTarget.applicationId}</span>.
              </p>
              <div>
                <label className="label-field">Reversal Reason</label>
                <input
                  type="text"
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  className="input-field"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReverseTarget(null)}
                  className="btn-secondary"
                  disabled={reversing}
                >
                  Cancel
                </button>
                <button type="submit" disabled={reversing} className="btn-danger">
                  {reversing ? 'Restoring Credit...' : 'Confirm Reversal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

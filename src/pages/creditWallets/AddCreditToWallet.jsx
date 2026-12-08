import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FileText,
  Hash,
  Paperclip,
  Plus,
  PlusCircle,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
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

function toCents(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function fromCents(cents) {
  return Math.round(Number(cents) || 0) / 100;
}

function generateSuggestedReference() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `CRD-${ymd}-${rand}`;
}

function makeIdempotencyKey() {
  return `IDEM-${Date.now()}-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

function todayDateInput() {
  return new Date().toISOString().slice(0, 10);
}

export default function AddCreditToWallet() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, hasPermission } = useAuth();

  const initialStudentId = searchParams.get('studentId') || '';
  const initialWalletId = searchParams.get('walletId') || '';

  // Student search & wallet retrieval
  const [studentSearch, setStudentSearch] = useState('');
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId);

  const [wallet, setWallet] = useState(null);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [walletError, setWalletError] = useState('');

  // Configurable reasons
  const [reasons, setReasons] = useState([]);
  const [loadingReasons, setLoadingReasons] = useState(true);
  const [reasonsModalOpen, setReasonsModalOpen] = useState(false);
  const [allReasons, setAllReasons] = useState([]);
  const [newReasonLabel, setNewReasonLabel] = useState('');
  const [newReasonDesc, setNewReasonDesc] = useState('');
  const [savingReason, setSavingReason] = useState(false);

  // Add Credit Form State
  const [creditAmount, setCreditAmount] = useState('');
  const [creditDate, setCreditDate] = useState(todayDateInput());
  const [referenceNumber, setReferenceNumber] = useState('');
  const [selectedReasonId, setSelectedReasonId] = useState('');
  const [description, setDescription] = useState('');
  const [supportingDocument, setSupportingDocument] = useState(null);
  const [documentUrlInput, setDocumentUrlInput] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);

  // Review & Confirm Modal
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completedResult, setCompletedResult] = useState(null);

  const canManageReasons =
    hasPermission('credit-wallets:add-credit') || hasPermission('credit-wallets:update');

  const addedByDisplay = useMemo(() => {
    if (!user) return 'Authorized Administrator';
    const full = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.fullName || '';
    return full ? `${full} (${user.email})` : user.email;
  }, [user]);

  const loadReasons = useCallback(async () => {
    setLoadingReasons(true);
    try {
      const res = await creditWalletService.getCreditReasons({ includeInactive: 'false' });
      const activeList = res.data?.data?.reasons || [];
      setReasons(activeList);
      setSelectedReasonId((prev) => prev || activeList[0]?._id || '');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load credit reasons.');
    } finally {
      setLoadingReasons(false);
    }
  }, []);

  const loadAllReasonsForModal = useCallback(async () => {
    try {
      const res = await creditWalletService.getCreditReasons({ includeInactive: 'true' });
      setAllReasons(res.data?.data?.reasons || []);
    } catch (err) {
      toast.error('Failed to load all credit reasons.');
    }
  }, []);

  useEffect(() => {
    loadReasons();
  }, [loadReasons]);

  // Search existing students
  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoadingStudents(true);
      try {
        const res = await customerService.getCustomers({
          search: studentSearch.trim() || undefined,
          limit: 50,
        });
        setStudents(res.data?.data || []);
      } catch {
        // Ignore transient search error
      } finally {
        setLoadingStudents(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [studentSearch]);

  // Retrieve wallet automatically when walletId query param or studentId changes
  const fetchWalletForSelection = useCallback(async (studentId, walletId = '') => {
    if (!studentId && !walletId) {
      setWallet(null);
      setWalletError('');
      return;
    }
    setLoadingWallet(true);
    setWalletError('');
    try {
      const res = walletId
        ? await creditWalletService.getWallet(walletId)
        : await creditWalletService.getWalletByStudent(studentId);
      const fetchedWallet = res.data?.data?.wallet || null;
      setWallet(fetchedWallet);
      if (fetchedWallet?.studentId && fetchedWallet.studentId !== studentId) {
        setSelectedStudentId(fetchedWallet.studentId);
      }
    } catch (err) {
      setWallet(null);
      setWalletError(
        err.response?.data?.message ||
          'No credit wallet found for the selected student. Create a credit wallet first.'
      );
    } finally {
      setLoadingWallet(false);
    }
  }, []);

  useEffect(() => {
    if (initialWalletId) {
      fetchWalletForSelection(initialStudentId, initialWalletId);
    } else if (selectedStudentId) {
      fetchWalletForSelection(selectedStudentId);
    } else {
      setWallet(null);
      setWalletError('');
    }
  }, [selectedStudentId, initialWalletId, initialStudentId, fetchWalletForSelection]);

  const selectedReasonObj = useMemo(
    () => reasons.find((r) => r._id === selectedReasonId) || null,
    [reasons, selectedReasonId]
  );

  // Decimal-safe projected balance calculation
  const amountCents = useMemo(() => {
    const n = Number(creditAmount);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return toCents(n);
  }, [creditAmount]);

  const projectedBalance = useMemo(() => {
    if (!wallet) return 0;
    const currentCents = toCents(wallet.availableCredit);
    return fromCents(currentCents + amountCents);
  }, [wallet, amountCents]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setSupportingDocument(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Supporting document must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSupportingDocument({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        fileSize: file.size,
        dataUrl: String(reader.result || ''),
        fileUrl: documentUrlInput.trim(),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleOpenReview = (e) => {
    e.preventDefault();
    if (!wallet) {
      toast.error('Please select a student with an active credit wallet.');
      return;
    }
    if (wallet.status !== 'Active') {
      toast.error(`Cannot add credit while wallet status is ${wallet.status}.`);
      return;
    }
    const num = Number(creditAmount);
    if (!Number.isFinite(num) || num <= 0) {
      toast.error('Credit amount must be strictly greater than zero.');
      return;
    }
    if (Math.abs(num * 100 - Math.round(num * 100)) > 1e-6) {
      toast.error('Credit amount cannot exceed 2 decimal places.');
      return;
    }
    if (!referenceNumber.trim()) {
      toast.error('Credit Reference Number is required.');
      return;
    }
    if (!selectedReasonId) {
      toast.error('Please select a Credit Reason.');
      return;
    }
    setReviewOpen(true);
  };

  const handleConfirmAddCredit = async () => {
    if (submitting || !wallet) return;
    setSubmitting(true);
    try {
      const docPayload =
        supportingDocument || documentUrlInput.trim()
          ? {
              fileName: supportingDocument?.fileName || 'External Document Link',
              mimeType: supportingDocument?.mimeType || '',
              fileSize: supportingDocument?.fileSize || 0,
              dataUrl: supportingDocument?.dataUrl || '',
              fileUrl: documentUrlInput.trim(),
            }
          : null;

      const res = await creditWalletService.addCredit({
        studentId: wallet.studentId,
        walletId: wallet._id,
        creditAmount: fromCents(amountCents),
        creditDate,
        referenceNumber: referenceNumber.trim().toUpperCase(),
        reasonId: selectedReasonId,
        reason: selectedReasonObj?.label || '',
        description: description.trim(),
        supportingDocument: docPayload,
        idempotencyKey,
      });

      const data = res.data?.data || {};
      setCompletedResult(data);
      setWallet(data.wallet || wallet);
      setReviewOpen(false);
      toast.success(
        `Added ${formatAED(fromCents(amountCents))} to wallet ${wallet.walletCode}.`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add credit to wallet.');
      setReviewOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForAnother = () => {
    setCompletedResult(null);
    setCreditAmount('');
    setReferenceNumber('');
    setDescription('');
    setSupportingDocument(null);
    setDocumentUrlInput('');
    setIdempotencyKey(makeIdempotencyKey());
  };

  const handleCreateReason = async (e) => {
    e.preventDefault();
    if (!newReasonLabel.trim()) {
      toast.error('Reason label is required.');
      return;
    }
    setSavingReason(true);
    try {
      const res = await creditWalletService.createCreditReason({
        label: newReasonLabel.trim(),
        description: newReasonDesc.trim(),
      });
      const created = res.data?.data?.reason;
      toast.success(`Added credit reason "${created?.label}".`);
      setNewReasonLabel('');
      setNewReasonDesc('');
      await Promise.all([loadReasons(), loadAllReasonsForModal()]);
      if (created?._id) setSelectedReasonId(created._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add credit reason.');
    } finally {
      setSavingReason(false);
    }
  };

  const handleToggleReasonActive = async (reason) => {
    try {
      await creditWalletService.updateCreditReason(reason._id, {
        isActive: !reason.isActive,
      });
      await Promise.all([loadReasons(), loadAllReasonsForModal()]);
      toast.success(`Updated "${reason.label}".`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update reason.');
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to={wallet ? `/credit-wallets/${wallet._id}` : '/credit-wallets'}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-ocean-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {wallet ? `Back to Wallet ${wallet.walletCode}` : 'Back to Credit Wallets'}
            </Link>
            <div className="flex items-center gap-2">
              <PlusCircle className="w-6 h-6 text-emerald-600" />
              <h1 className="text-2xl font-bold text-slate-900">Add Credit to Student Wallet</h1>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Issue non-monetary student wallet credit cleanly into an immutable ledger without modifying invoices or refunds.
            </p>
          </div>
          {canManageReasons && (
            <button
              type="button"
              onClick={() => {
                loadAllReasonsForModal();
                setReasonsModalOpen(true);
              }}
              className="btn-secondary inline-flex items-center gap-2 self-start sm:self-auto text-xs"
            >
              <Settings className="w-4 h-4" />
              Configure Credit Reasons
            </button>
          )}
        </div>

        {/* Success Banner after atomic commit */}
        {completedResult && (
          <div className="card p-6 border-2 border-emerald-200 bg-emerald-50/50 space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <h2 className="text-lg font-bold text-emerald-900">
                  Credit Added Successfully
                </h2>
                <p className="text-sm text-emerald-800 mt-0.5">
                  Transaction{' '}
                  <span className="font-mono font-bold">
                    {completedResult.transaction?.transactionId}
                  </span>{' '}
                  (Ref:{' '}
                  <span className="font-mono font-semibold">
                    {completedResult.transaction?.referenceNumber}
                  </span>
                  ) saved. Wallet{' '}
                  <span className="font-mono font-semibold">
                    {completedResult.wallet?.walletCode}
                  </span>{' '}
                  available balance is now{' '}
                  <span className="font-bold">
                    {formatAED(completedResult.wallet?.availableCredit)}
                  </span>
                  .
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate(`/credit-wallets/${completedResult.wallet?._id}`)}
                className="btn-primary text-xs"
              >
                View Updated Wallet &amp; History
              </button>
              <button
                type="button"
                onClick={handleResetForAnother}
                className="btn-secondary text-xs"
              >
                Add Another Credit
              </button>
            </div>
          </div>
        )}

        {/* Main Form */}
        {!completedResult && (
          <form onSubmit={handleOpenReview} className="space-y-6">
            {/* Step 1: Student Search & Wallet Retrieval */}
            <div className="card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <User className="w-4 h-4 text-ocean-600" />
                  1. Student Selection &amp; Wallet Lookup
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label-field">Student Search</label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Search existing student by name, email, phone..."
                      className="input-field pl-9"
                    />
                  </div>
                </div>

                <div>
                  <label className="label-field">
                    Student Selection <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="input-field"
                    required
                  >
                    <option value="">
                      {loadingStudents ? 'Searching students...' : '-- Select an existing student --'}
                    </option>
                    {wallet &&
                      !students.some((s) => String(s._id) === String(wallet.studentId)) && (
                        <option value={wallet.studentId}>
                          {wallet.studentName} ({wallet.studentEmail || wallet.studentPhone})
                        </option>
                      )}
                    {students.map((st) => (
                      <option key={st._id} value={st._id}>
                        {st.fullName} · {st.email || st.phone}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Retrieved Wallet Summary */}
              {loadingWallet ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <Loader label="Retrieving student's credit wallet..." />
                </div>
              ) : walletError ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start justify-between gap-3 text-sm text-amber-900">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Credit Wallet Not Found</p>
                      <p className="text-xs mt-0.5 text-amber-800">{walletError}</p>
                    </div>
                  </div>
                  <Link to="/credit-wallets" className="btn-secondary text-xs shrink-0">
                    Go to Wallets
                  </Link>
                </div>
              ) : wallet ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] uppercase font-semibold text-slate-500">
                      Student ID
                    </div>
                    <div className="font-mono text-xs font-bold text-slate-900 mt-1 break-all">
                      {wallet.studentCode
                        ? `${wallet.studentCode} (${wallet.studentId})`
                        : wallet.studentId}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] uppercase font-semibold text-slate-500">
                      Student Name
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-1">
                      {wallet.studentName}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] uppercase font-semibold text-slate-500">
                      Wallet ID &amp; Status
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="font-mono text-sm font-bold text-ocean-700">
                        {wallet.walletCode}
                      </span>
                      <span
                        className={`badge ${
                          wallet.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {wallet.status}
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-[11px] uppercase font-semibold text-emerald-700">
                      Current Available Credit
                    </div>
                    <div className="text-lg font-bold text-emerald-800 mt-0.5">
                      {formatAED(wallet.availableCredit)}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Step 2: Credit Transaction Details */}
            <div className="card p-6 space-y-5">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-ocean-600" />
                2. Credit Transaction Details
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="label-field">
                    Credit Amount (AED) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(e.target.value)}
                    placeholder="e.g. 150.00"
                    className="input-field font-semibold"
                    required
                  />
                  {wallet && amountCents > 0 && (
                    <p className="text-xs text-emerald-700 font-medium mt-1">
                      New Balance: {formatAED(projectedBalance)}
                    </p>
                  )}
                </div>

                <div>
                  <label className="label-field">
                    Credit Date <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="date"
                      value={creditDate}
                      onChange={(e) => setCreditDate(e.target.value)}
                      className="input-field pl-9"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="label-field">
                    Credit Reference Number <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={referenceNumber}
                        onChange={(e) => setReferenceNumber(e.target.value.toUpperCase())}
                        placeholder="e.g. CRD-20261207-1024"
                        className="input-field pl-9 font-mono uppercase"
                        maxLength={80}
                        required
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setReferenceNumber(generateSuggestedReference())}
                      className="btn-secondary px-2.5 text-xs shrink-0 inline-flex items-center gap-1"
                      title="Generate unique reference number"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Auto
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label-field">
                    Credit Reason <span className="text-rose-500">*</span>
                  </label>
                  {loadingReasons ? (
                    <p className="text-xs text-slate-500 py-2">Loading configured reasons...</p>
                  ) : (
                    <select
                      value={selectedReasonId}
                      onChange={(e) => setSelectedReasonId(e.target.value)}
                      className="input-field"
                      required
                    >
                      <option value="">-- Select credit reason --</option>
                      {reasons.map((r) => (
                        <option key={r._id} value={r._id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="label-field">Added By</label>
                  <input
                    type="text"
                    value={addedByDisplay}
                    readOnly
                    className="input-field bg-slate-50 text-slate-600 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="label-field">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide details explaining why credit is being added to this student's wallet..."
                  className="input-field"
                  maxLength={1000}
                />
              </div>

              {/* Optional Supporting Document */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>Supporting Document (Optional)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="label-field text-xs">Upload Document (PDF / Image, max 5 MB)</label>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={handleFileChange}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-ocean-50 file:text-ocean-700 hover:file:bg-ocean-100"
                    />
                    {supportingDocument?.fileName && (
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-emerald-700">
                        <FileText className="w-3.5 h-3.5" />
                        <span>{supportingDocument.fileName}</span>
                        <button
                          type="button"
                          onClick={() => setSupportingDocument(null)}
                          className="text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="label-field text-xs">Or Supporting Document Reference / URL</label>
                    <input
                      type="text"
                      value={documentUrlInput}
                      onChange={(e) => setDocumentUrlInput(e.target.value)}
                      placeholder="https://... or internal approval reference"
                      className="input-field text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Financial Integrity Guard: Transactions execute inside an atomic database transaction with decimal-safe calculations, unique reference validation, and an immutable audit log. Existing Refund and Payment records are never modified.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Link to="/credit-wallets" className="btn-secondary">
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={!wallet || wallet.status !== 'Active' || amountCents <= 0}
                  className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Review Credit Transaction
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Review & Confirm Transaction Modal */}
      {reviewOpen && wallet && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Review Credit Addition</h2>
                <p className="text-xs text-slate-500">
                  Verify all financial details before confirming this immutable credit transaction.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-xs text-slate-500">Student Name</span>
                  <div className="font-semibold text-slate-900">{wallet.studentName}</div>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Wallet ID</span>
                  <div className="font-mono font-bold text-ocean-700">{wallet.walletCode}</div>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Reference Number</span>
                  <div className="font-mono font-semibold text-slate-900">
                    {referenceNumber.trim().toUpperCase()}
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Credit Date</span>
                  <div className="font-medium text-slate-900">{creditDate}</div>
                </div>
                <div className="col-span-2">
                  <span className="text-xs text-slate-500">Reason</span>
                  <div className="font-medium text-slate-900">{selectedReasonObj?.label}</div>
                </div>
                {description.trim() && (
                  <div className="col-span-2">
                    <span className="text-xs text-slate-500">Description</span>
                    <div className="text-slate-700 text-xs mt-0.5">{description.trim()}</div>
                  </div>
                )}
                <div className="col-span-2">
                  <span className="text-xs text-slate-500">Added By</span>
                  <div className="text-slate-800 text-xs mt-0.5">{addedByDisplay}</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                <div className="flex justify-between text-xs text-emerald-800">
                  <span>Current Available Balance</span>
                  <span className="font-semibold">{formatAED(wallet.availableCredit)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-emerald-700">
                  <span>Credit Amount to Add</span>
                  <span>+ {formatAED(fromCents(amountCents))}</span>
                </div>
                <div className="pt-2 border-t border-emerald-200 flex justify-between text-base font-bold text-emerald-900">
                  <span>Projected New Balance</span>
                  <span>{formatAED(projectedBalance)}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewOpen(false)}
                  className="btn-secondary"
                  disabled={submitting}
                >
                  Back to Edit
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAddCredit}
                  disabled={submitting}
                  className="btn-primary inline-flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Processing Credit...' : 'Confirm & Save Credit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Configurable Credit Reasons Modal */}
      {reasonsModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Configure Credit Reasons</h2>
                <p className="text-xs text-slate-500">
                  Add or enable/disable credit reasons without hardcoding policy rules.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReasonsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              <form onSubmit={handleCreateReason} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold uppercase text-slate-700">Add New Credit Reason</div>
                <input
                  type="text"
                  value={newReasonLabel}
                  onChange={(e) => setNewReasonLabel(e.target.value)}
                  placeholder="Reason Label (e.g. Camp Weather Reschedule)"
                  className="input-field"
                  required
                />
                <input
                  type="text"
                  value={newReasonDesc}
                  onChange={(e) => setNewReasonDesc(e.target.value)}
                  placeholder="Optional description"
                  className="input-field text-xs"
                />
                <button
                  type="submit"
                  disabled={savingReason}
                  className="btn-primary text-xs inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {savingReason ? 'Saving...' : 'Add Reason'}
                </button>
              </form>

              <div className="space-y-2">
                {allReasons.map((r) => (
                  <div
                    key={r._id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{r.label}</div>
                      <div className="text-[11px] font-mono text-slate-400">{r.code}</div>
                      {r.description && <div className="text-xs text-slate-500 mt-0.5">{r.description}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleReasonActive(r)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                        r.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {r.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  GitBranch,
  RefreshCw,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import Loader from '../common/Loader';
import transactionReferenceService from '../../services/transactionReferenceService';
import { formatAED } from '../../utils/currency';

const TYPE_META = {
  invoice: {
    title: 'Invoice Transaction Details',
    badge: 'Tax Invoice',
    icon: FileText,
    badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200',
  },
  payment: {
    title: 'Payment Transaction Details',
    badge: 'Payment',
    icon: CreditCard,
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  },
  refund: {
    title: 'Refund Transaction Details',
    badge: 'Refund',
    icon: RefreshCw,
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200',
  },
};

function formatDate(val, withTime = true) {
  if (!val) return '—';
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-AE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

function getStudentDisplay(record) {
  if (record?.resolvedStudent) {
    return {
      name: record.resolvedStudent.studentName || '—',
      id: record.resolvedStudent.studentCode || record.resolvedStudent.studentId || '—',
      rawId: record.resolvedStudent.studentId || '',
    };
  }
  const st = record?.student || record?.invoice?.student || record?.customer || record?.invoice?.customer;
  return {
    name: st?.fullName || '—',
    id: st?.studentCode || st?._id || '—',
    rawId: st?._id || '',
  };
}

export default function TransactionDetailModal({
  type = 'auto',
  referenceKey,
  displayLabel,
  canGoBack = false,
  onGoBack,
  onNavigateReference,
  onClose,
}) {
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);
  const [resolved, setResolved] = useState(null);

  const fetchDetails = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    try {
      const res = await transactionReferenceService.resolve(type, referenceKey);
      setResolved(res.data?.data || null);
    } catch (err) {
      setResolved(null);
      setErrorState({
        status: err.response?.status || 500,
        message: err.response?.data?.message || 'Unable to load transaction details.',
      });
    } finally {
      setLoading(false);
    }
  }, [type, referenceKey]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const resolvedType = resolved?.transactionType || (type !== 'auto' ? type : 'invoice');
  const meta = TYPE_META[resolvedType] || TYPE_META.invoice;
  const Icon = meta.icon;
  const studentInfo = resolved?.record ? getStudentDisplay(resolved.record) : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            {canGoBack && (
              <button
                type="button"
                onClick={onGoBack}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 shrink-0"
                title="Back to previous reference"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="w-9 h-9 rounded-xl bg-ocean-50 text-ocean-700 flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`badge ${meta.badgeClass}`}>{meta.badge}</span>
                <span className="font-mono text-sm font-bold text-slate-900 truncate">
                  {resolved?.reference || displayLabel || referenceKey}
                </span>
              </div>
              <p className="text-xs text-slate-500">{meta.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {resolved && (
              <Link
                to={`/finance/transactions/${encodeURIComponent(resolvedType)}/${encodeURIComponent(referenceKey)}`}
                onClick={onClose}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Full View
                <ExternalLink className="w-3 h-3" />
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close popup"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {loading ? (
            <div className="py-10">
              <Loader label="Loading transaction details..." />
            </div>
          ) : errorState || !resolved ? (
            <div className="py-8 text-center space-y-3">
              <div
                className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${
                  errorState?.status === 403
                    ? 'bg-amber-50 text-amber-600'
                    : 'bg-rose-50 text-rose-600'
                }`}
              >
                {errorState?.status === 403 ? (
                  <ShieldAlert className="w-6 h-6" />
                ) : (
                  <AlertCircle className="w-6 h-6" />
                )}
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {errorState?.status === 403
                  ? 'Unauthorized Transaction Access'
                  : 'Transaction Not Available'}
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {errorState?.message || 'Could not locate this financial transaction.'}
              </p>
            </div>
          ) : (
            <>
              {/* A. INVOICE TRANSACTION DETAILS */}
              {resolvedType === 'invoice' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Invoice Number
                      </div>
                      <div className="font-mono text-sm font-bold text-marine mt-1">
                        {resolved.record.invoiceNumber}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Original Invoice Amount
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-1">
                        {formatAED(resolved.record.totalAmount)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Tax Information
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-1">
                        {resolved.record.taxAmount > 0 || resolved.record.taxRate > 0
                          ? `${formatAED(resolved.record.taxAmount)} (${resolved.record.taxRate ?? 0}%)`
                          : 'No Tax (0.00 AED)'}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-[11px] uppercase font-semibold text-emerald-700">
                        Invoice Status
                      </div>
                      <div className="inline-flex items-center gap-1 text-sm font-bold text-emerald-800 mt-1">
                        <CheckCircle2 className="w-4 h-4" />
                        {resolved.record.status}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Student Name
                      </div>
                      <div className="font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                        <User className="w-4 h-4 text-slate-400" />
                        {studentInfo.name}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Student ID
                      </div>
                      <div className="font-mono text-xs font-semibold text-slate-800 mt-1 break-all">
                        {studentInfo.id}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Invoice Date
                      </div>
                      <div className="font-medium text-slate-800 mt-1 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        {formatDate(resolved.record.issuedDate || resolved.record.createdAt)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Due Date
                      </div>
                      <div className="font-medium text-slate-800 mt-1">
                        {resolved.record.dueDate ? formatDate(resolved.record.dueDate, false) : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Associated Payments & Refunds */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                      <div className="text-xs font-bold uppercase text-slate-600">
                        Associated Payment References ({resolved.related?.payments?.length || 0})
                      </div>
                      {!resolved.related?.payments?.length ? (
                        <p className="text-xs text-slate-500">No payments linked to this invoice.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {resolved.related.payments.map((p) => (
                            <button
                              key={p._id}
                              type="button"
                              onClick={() =>
                                onNavigateReference?.('payment', p._id, p.transactionId)
                              }
                              className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 hover:bg-ocean-50 border border-slate-200 text-xs transition-colors"
                            >
                              <span className="font-mono font-bold text-tide inline-flex items-center gap-1">
                                {p.transactionId}
                                <ExternalLink className="w-3 h-3" />
                              </span>
                              <span className="font-semibold text-slate-800">
                                {formatAED(p.amount)} · {p.status}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                      <div className="text-xs font-bold uppercase text-slate-600">
                        Associated Refund References ({resolved.related?.refunds?.length || 0})
                      </div>
                      {!resolved.related?.refunds?.length ? (
                        <p className="text-xs text-slate-500">No refunds linked to this invoice.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {resolved.related.refunds.map((r) => (
                            <button
                              key={r._id}
                              type="button"
                              onClick={() => onNavigateReference?.('refund', r._id, r.refundId)}
                              className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-rose-50/50 hover:bg-rose-50 border border-rose-200 text-xs transition-colors"
                            >
                              <span className="font-mono font-bold text-rose-700 inline-flex items-center gap-1">
                                {r.refundId}
                                <ExternalLink className="w-3 h-3" />
                              </span>
                              <span className="font-semibold text-rose-800">
                                -{formatAED(r.amount)} · {r.status}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* B. PAYMENT TRANSACTION DETAILS */}
              {resolvedType === 'payment' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Payment Reference
                      </div>
                      <div className="font-mono text-sm font-bold text-tide mt-1">
                        {resolved.record.transactionId}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-[11px] uppercase font-semibold text-emerald-700">
                        Payment Amount
                      </div>
                      <div className="text-lg font-bold text-emerald-800 mt-1">
                        {formatAED(resolved.record.amount)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Payment Method
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-1">
                        {resolved.record.paymentMethod}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Payment Status
                      </div>
                      <div className="text-sm font-bold text-emerald-700 mt-1">
                        {resolved.record.status}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Student Name
                      </div>
                      <div className="font-semibold text-slate-900 mt-1">{studentInfo.name}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Student ID
                      </div>
                      <div className="font-mono text-xs font-semibold text-slate-800 mt-1 break-all">
                        {studentInfo.id}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Payment Date
                      </div>
                      <div className="font-medium text-slate-800 mt-1">
                        {formatDate(resolved.record.paidAt || resolved.record.createdAt)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Related Invoice Number
                      </div>
                      <div className="mt-1">
                        {resolved.record.invoice ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateReference?.(
                                'invoice',
                                resolved.record.invoice._id,
                                resolved.record.invoice.invoiceNumber
                              )
                            }
                            className="font-mono text-sm font-bold text-tide hover:underline inline-flex items-center gap-1"
                          >
                            {resolved.record.invoice.invoiceNumber}
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-slate-500">Direct Payment (No Invoice)</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* C. REFUND TRANSACTION DETAILS */}
              {resolvedType === 'refund' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Refund Reference
                      </div>
                      <div className="font-mono text-sm font-bold text-rose-700 mt-1">
                        {resolved.record.refundId}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
                      <div className="text-[11px] uppercase font-semibold text-rose-700">
                        Refund Amount
                      </div>
                      <div className="text-lg font-bold text-rose-800 mt-1">
                        -{formatAED(resolved.record.amount)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Refund Date
                      </div>
                      <div className="text-xs font-semibold text-slate-800 mt-1">
                        {formatDate(resolved.record.processedAt || resolved.record.createdAt)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Refund Status
                      </div>
                      <div className="text-sm font-bold text-emerald-700 mt-1">
                        {resolved.record.status}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Student Name
                      </div>
                      <div className="font-semibold text-slate-900 mt-1">{studentInfo.name}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Student ID
                      </div>
                      <div className="font-mono text-xs font-semibold text-slate-800 mt-1 break-all">
                        {studentInfo.id}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Original Invoice Reference
                      </div>
                      <div className="mt-1">
                        {resolved.record.invoice ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateReference?.(
                                'invoice',
                                resolved.record.invoice._id,
                                resolved.record.invoice.invoiceNumber
                              )
                            }
                            className="font-mono text-sm font-bold text-tide hover:underline inline-flex items-center gap-1"
                          >
                            {resolved.record.invoice.invoiceNumber}
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Original Payment Reference
                      </div>
                      <div className="mt-1">
                        {resolved.record.payment ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateReference?.(
                                'payment',
                                resolved.record.payment._id,
                                resolved.record.payment.transactionId
                              )
                            }
                            className="font-mono text-sm font-bold text-tide hover:underline inline-flex items-center gap-1"
                          >
                            {resolved.record.payment.transactionId}
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-slate-500">Manual Refund</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-sm">
                    <div className="text-[11px] uppercase font-semibold text-slate-500">
                      Refund Reason
                    </div>
                    <p className="text-slate-800 mt-1">{resolved.record.reason || '—'}</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
          {resolved ? (
            <Link
              to={`/finance/traceability/${encodeURIComponent(resolvedType)}/${encodeURIComponent(referenceKey)}`}
              onClick={onClose}
              className="btn-secondary text-xs inline-flex items-center gap-1.5"
            >
              <GitBranch className="w-3.5 h-3.5 text-ocean-600" />
              Trace Invoice → Payments → Refunds
            </Link>
          ) : (
            <span />
          )}
          <button type="button" onClick={onClose} className="btn-secondary text-xs">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

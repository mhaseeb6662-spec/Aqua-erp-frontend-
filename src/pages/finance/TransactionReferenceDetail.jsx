import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileCheck,
  FileText,
  RefreshCw,
  ShieldAlert,
  User,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import TransactionReferenceLink from '../../components/finance/TransactionReferenceLink';
import transactionReferenceService from '../../services/transactionReferenceService';
import { formatAED } from '../../utils/currency';

const TYPE_META = {
  invoice: {
    label: 'Tax Invoice',
    icon: FileText,
    badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200',
  },
  payment: {
    label: 'Payment Transaction',
    icon: CreditCard,
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  },
  refund: {
    label: 'Refund Transaction',
    icon: RefreshCw,
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200',
  },
};

function formatDateTime(val) {
  if (!val) return '—';
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-AE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TransactionReferenceDetail() {
  const { type = 'auto', ref = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null); // { status, message }
  const [resolved, setResolved] = useState(null);

  const loadReference = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    try {
      const res = await transactionReferenceService.resolve(type, ref);
      setResolved(res.data?.data || null);
    } catch (err) {
      const status = err.response?.status || 500;
      const message =
        err.response?.data?.message || 'Unable to retrieve transaction reference details.';
      setErrorState({ status, message });
      setResolved(null);
    } finally {
      setLoading(false);
    }
  }, [type, ref]);

  useEffect(() => {
    loadReference();
  }, [loadReference]);

  const handleGoBack = () => {
    if (location.state?.from) {
      navigate(location.state.from);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/finance/invoices');
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-12">
          <Loader label={`Resolving ${type} reference "${ref}"...`} />
        </div>
      </DashboardLayout>
    );
  }

  if (errorState || !resolved) {
    const isForbidden = errorState?.status === 403;
    return (
      <DashboardLayout>
        <div className="max-w-lg mx-auto mt-10 card p-8 text-center space-y-4">
          <div
            className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${
              isForbidden ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
            }`}
          >
            {isForbidden ? (
              <ShieldAlert className="w-6 h-6" />
            ) : (
              <AlertCircle className="w-6 h-6" />
            )}
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            {isForbidden ? 'Unauthorized Transaction Access' : 'Transaction Reference Not Found'}
          </h2>
          <p className="text-sm text-slate-600">
            {errorState?.message || `No matching record found for "${ref}".`}
          </p>
          <div className="pt-2 flex justify-center gap-2">
            <button
              type="button"
              onClick={handleGoBack}
              className="btn-secondary inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Go Back
            </button>
            <Link to="/finance/invoices" className="btn-primary">
              Finance Invoices
            </Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const { transactionType, reference, record, related } = resolved;
  const meta = TYPE_META[transactionType] || TYPE_META.invoice;
  const TypeIcon = meta.icon;

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={handleGoBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-tide"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Financial Listing
            </button>
            <div className="flex flex-wrap items-center gap-3">
              <span className={`badge inline-flex items-center gap-1.5 ${meta.badgeClass}`}>
                <TypeIcon className="w-3.5 h-3.5" />
                {meta.label}
              </span>
              <h1 className="text-2xl font-bold font-mono text-marine">{reference}</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-3 h-3" />
                {record.status}
              </span>
            </div>
          </div>
        </div>

        {/* INVOICE DETAILS */}
        {transactionType === 'invoice' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="card p-4">
                <div className="text-xs uppercase font-semibold text-slate-500">Total Amount</div>
                <div className="text-xl font-bold text-marine mt-1">
                  {formatAED(record.totalAmount)}
                </div>
              </div>
              <div className="card p-4">
                <div className="text-xs uppercase font-semibold text-slate-500">Amount Paid</div>
                <div className="text-xl font-bold text-emerald-700 mt-1">
                  {formatAED(record.amountPaid)}
                </div>
              </div>
              <div className="card p-4">
                <div className="text-xs uppercase font-semibold text-slate-500">Refunded</div>
                <div className="text-xl font-bold text-rose-700 mt-1">
                  {formatAED(record.amountRefunded)}
                </div>
              </div>
              <div className="card p-4 border-l-4 border-l-amber-500">
                <div className="text-xs uppercase font-semibold text-slate-500">Balance Due</div>
                <div className="text-xl font-bold text-amber-700 mt-1">
                  {formatAED(record.balanceDue)}
                </div>
              </div>
            </div>

            <div className="card p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Customer / Payer</div>
                <div className="font-semibold text-slate-900 mt-1">
                  {record.customer?.fullName || '—'}
                </div>
                <div className="text-xs text-slate-500">{record.customer?.email || ''}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Student</div>
                <div className="font-semibold text-slate-900 mt-1">
                  {record.student?.fullName || record.customer?.fullName || '—'}
                </div>
                {record.student?.studentCode && (
                  <div className="text-xs font-mono text-slate-500">{record.student.studentCode}</div>
                )}
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Program / Branch</div>
                <div className="font-semibold text-slate-900 mt-1">
                  {record.program?.title || 'General Invoice'}
                </div>
                <div className="text-xs text-slate-500">{record.branch?.name || ''}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Issue Date</div>
                <div className="font-medium text-slate-800 mt-1 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {formatDateTime(record.issuedDate)}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Due Date</div>
                <div className="font-medium text-slate-800 mt-1">
                  {formatDateTime(record.dueDate)}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Invoiced By</div>
                <div className="font-medium text-slate-800 mt-1">
                  {record.invoicedBy?.fullName || record.invoicedBy?.email || 'Aqua Staff'}
                </div>
              </div>
            </div>

            {/* Line Items */}
            {record.lineItems?.length > 0 && (
              <div className="card overflow-hidden">
                <div className="px-6 py-3.5 border-b border-slate-200 font-bold text-sm text-slate-900">
                  Invoice Line Items
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 uppercase text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3 text-right">Qty</th>
                        <th className="px-4 py-3 text-right">Unit Price</th>
                        <th className="px-4 py-3 text-right">Tax / VAT</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {record.lineItems.map((li, idx) => (
                        <tr key={li._id || idx}>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{li.item}</div>
                            {li.description && (
                              <div className="text-xs text-slate-500">{li.description}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">{li.quantity}</td>
                          <td className="px-4 py-3 text-right">{formatAED(li.unitPrice)}</td>
                          <td className="px-4 py-3 text-right">{formatAED(li.taxAmount)}</td>
                          <td className="px-4 py-3 text-right font-semibold">{formatAED(li.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* PAYMENT DETAILS */}
        {transactionType === 'payment' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="card p-5 border-l-4 border-l-emerald-500">
                <div className="text-xs uppercase font-semibold text-slate-500">Payment Amount</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">
                  {formatAED(record.amount)}
                </div>
              </div>
              <div className="card p-5">
                <div className="text-xs uppercase font-semibold text-slate-500">Payment Method</div>
                <div className="text-base font-bold text-slate-900 mt-1">
                  {record.paymentMethod} ({record.provider || 'Manual'})
                </div>
              </div>
              <div className="card p-5">
                <div className="text-xs uppercase font-semibold text-slate-500">Paid At</div>
                <div className="text-base font-bold text-slate-900 mt-1">
                  {formatDateTime(record.paidAt)}
                </div>
              </div>
            </div>

            <div className="card p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Transaction ID</div>
                <div className="font-mono font-bold text-slate-900 mt-1">{record.transactionId}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Approval / Gateway Ref</div>
                <div className="font-mono text-slate-800 mt-1">
                  {record.approvalCode || record.gatewayReference || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Linked Invoice</div>
                <div className="mt-1">
                  {record.invoice ? (
                    <TransactionReferenceLink
                      type="invoice"
                      value={record.invoice.invoiceNumber}
                      targetId={record.invoice._id}
                    />
                  ) : (
                    <span className="text-slate-500">Direct Payment</span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Customer</div>
                <div className="font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  {record.customer?.fullName || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Recorded By</div>
                <div className="font-medium text-slate-800 mt-1">
                  {record.recordedBy?.fullName || record.recordedBy?.email || 'System'}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Notes</div>
                <div className="text-xs text-slate-600 mt-1">{record.notes || '—'}</div>
              </div>
            </div>
          </div>
        )}

        {/* REFUND DETAILS */}
        {transactionType === 'refund' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="card p-5 border-l-4 border-l-rose-500">
                <div className="text-xs uppercase font-semibold text-slate-500">Refund Amount</div>
                <div className="text-2xl font-bold text-rose-700 mt-1">
                  -{formatAED(record.amount)}
                </div>
              </div>
              <div className="card p-5">
                <div className="text-xs uppercase font-semibold text-slate-500">Refund Status</div>
                <div className="text-base font-bold text-slate-900 mt-1">{record.status}</div>
              </div>
              <div className="card p-5">
                <div className="text-xs uppercase font-semibold text-slate-500">Processed Date</div>
                <div className="text-base font-bold text-slate-900 mt-1">
                  {formatDateTime(record.processedAt || record.createdAt)}
                </div>
              </div>
            </div>

            <div className="card p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Refund ID</div>
                <div className="font-mono font-bold text-rose-700 mt-1">{record.refundId}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">
                  Original Payment Transaction
                </div>
                <div className="mt-1">
                  {record.payment ? (
                    <TransactionReferenceLink
                      type="payment"
                      value={record.payment.transactionId}
                      targetId={record.payment._id}
                    />
                  ) : (
                    <span className="text-slate-500">Manual Refund</span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Linked Invoice</div>
                <div className="mt-1">
                  {record.invoice ? (
                    <TransactionReferenceLink
                      type="invoice"
                      value={record.invoice.invoiceNumber}
                      targetId={record.invoice._id}
                    />
                  ) : (
                    <span className="text-slate-500">—</span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Customer</div>
                <div className="font-semibold text-slate-900 mt-1">
                  {record.customer?.fullName || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Processed By</div>
                <div className="font-medium text-slate-800 mt-1">
                  {record.processedBy?.fullName || record.processedBy?.email || 'Administrator'}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-semibold">Refund Reason</div>
                <div className="text-slate-700 mt-1">{record.reason}</div>
              </div>
            </div>
          </div>
        )}

        {/* Related Linked Transactions Section */}
        {(related?.payments?.length > 0 || related?.refunds?.length > 0 || related?.receipts?.length > 0) && (
          <div className="card p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Linked Financial Records &amp; Cross-References
            </h2>

            {related.payments?.length > 0 && (
              <div>
                <div className="text-xs font-bold uppercase text-slate-500 mb-2">
                  Associated Payments ({related.payments.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {related.payments.map((p) => (
                    <div
                      key={p._id}
                      className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center gap-2"
                    >
                      <TransactionReferenceLink
                        type="payment"
                        value={p.transactionId}
                        targetId={p._id}
                      />
                      <span className="text-slate-600">{formatAED(p.amount)}</span>
                      <span className="text-slate-400">({p.status})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {related.refunds?.length > 0 && (
              <div>
                <div className="text-xs font-bold uppercase text-slate-500 mb-2">
                  Associated Refunds ({related.refunds.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {related.refunds.map((r) => (
                    <div
                      key={r._id}
                      className="px-3 py-2 rounded-xl bg-rose-50/50 border border-rose-200 text-xs flex items-center gap-2"
                    >
                      <TransactionReferenceLink
                        type="refund"
                        value={r.refundId}
                        targetId={r._id}
                      />
                      <span className="text-rose-700 font-semibold">-{formatAED(r.amount)}</span>
                      <span className="text-slate-500">{r.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {related.receipts?.length > 0 && (
              <div>
                <div className="text-xs font-bold uppercase text-slate-500 mb-2">
                  Associated Receipts ({related.receipts.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {related.receipts.map((rc) => (
                    <div
                      key={rc._id}
                      className="px-3 py-2 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs inline-flex items-center gap-2"
                    >
                      <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="font-mono font-semibold text-emerald-800">
                        {rc.receiptNumber}
                      </span>
                      <span className="text-slate-600">{formatAED(rc.amountPaid)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  GitBranch,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import TransactionReferenceLink from '../../components/finance/TransactionReferenceLink';
import transactionTraceabilityService from '../../services/transactionTraceabilityService';
import { formatAED } from '../../utils/currency';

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

export default function TransactionTraceability() {
  const { type: paramType, ref: paramRef } = useParams();
  const navigate = useNavigate();

  const [searchType, setSearchType] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const [traceData, setTraceData] = useState(null);
  const [loadingTrace, setLoadingTrace] = useState(false);
  const [traceError, setTraceError] = useState(null);

  const [auditLogs, setAuditLogs] = useState([]);
  const [showAuditTab, setShowAuditTab] = useState(false);

  const loadSearch = useCallback(async () => {
    setSearching(true);
    try {
      const res = await transactionTraceabilityService.search({
        type: searchType,
        search: searchTerm.trim() || undefined,
        limit: 12,
      });
      setSearchResults(res.data?.data?.transactions || []);
    } catch {
      // ignore transient
    } finally {
      setSearching(false);
    }
  }, [searchType, searchTerm]);

  useEffect(() => {
    const t = setTimeout(() => loadSearch(), 200);
    return () => clearTimeout(t);
  }, [loadSearch]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const res = await transactionTraceabilityService.getAuditLogs();
      setAuditLogs(res.data?.data?.auditLogs || []);
    } catch {
      // ignore if user lacks reports view
    }
  }, []);

  const loadTrace = useCallback(
    async (t, r) => {
      if (!r) {
        setTraceData(null);
        setTraceError(null);
        return;
      }
      setLoadingTrace(true);
      setTraceError(null);
      try {
        const res = await transactionTraceabilityService.trace(t || 'auto', r);
        setTraceData(res.data?.data || null);
        loadAuditLogs();
      } catch (err) {
        setTraceData(null);
        setTraceError({
          status: err.response?.status || 500,
          message:
            err.response?.data?.message || 'Unable to resolve transaction traceability graph.',
        });
      } finally {
        setLoadingTrace(false);
      }
    },
    [loadAuditLogs]
  );

  useEffect(() => {
    if (paramRef) {
      loadTrace(paramType || 'auto', paramRef);
    } else {
      setTraceData(null);
      setTraceError(null);
      loadAuditLogs();
    }
  }, [paramType, paramRef, loadTrace, loadAuditLogs]);

  const handleSelectTrace = (t, r) => {
    navigate(`/finance/traceability/${encodeURIComponent(t)}/${encodeURIComponent(r)}`);
  };

  const handleDirectLookup = (e) => {
    e.preventDefault();
    const cleaned = searchTerm.trim();
    if (!cleaned) {
      toast.error('Enter an Invoice #, Payment ID, or Refund ID to trace.');
      return;
    }
    handleSelectTrace(searchType === 'all' ? 'auto' : searchType, cleaned);
  };

  const inv = traceData?.invoice || null;
  const payments = traceData?.payments || [];
  const refunds = traceData?.refunds || [];
  const unlinkedRefunds = traceData?.graph?.unlinkedRefunds || [];
  const issues = traceData?.integrity?.issues || [];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ocean-600 mb-1">
              <GitBranch className="w-4 h-4" />
              <span>Financial Audit &amp; Traceability</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Invoice, Payment &amp; Refund Traceability
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Trace exact foreign-key relationships across Invoice → Payments → Refunds and detect missing or inconsistent references without altering financial records.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAuditTab((v) => !v);
              loadAuditLogs();
            }}
            className="btn-secondary inline-flex items-center gap-2 self-start text-xs"
          >
            <Activity className="w-4 h-4" />
            {showAuditTab ? 'Hide Trace Audit Logs' : `Trace Access Audit Logs (${auditLogs.length})`}
          </button>
        </div>

        {/* Search & Pick Transaction Bar */}
        <div className="card p-4 space-y-4">
          <form onSubmit={handleDirectLookup} className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-3">
              <select
                value={searchType}
                onChange={(e) => setSearchType(e.target.value)}
                className="input-field"
              >
                <option value="all">All Types (Auto-Detect)</option>
                <option value="invoice">Invoice (AFA-...)</option>
                <option value="payment">Payment (PAY-...)</option>
                <option value="refund">Refund (RFD-...)</option>
              </select>
            </div>
            <div className="md:col-span-7 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search or enter Invoice #, Payment Reference, or Refund ID..."
                className="input-field pl-9 font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <button type="submit" className="btn-primary w-full text-xs">
                Trace Reference
              </button>
            </div>
          </form>

          {/* Quick Select List */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              {searching ? 'Searching financial records...' : 'Select a Record to Trace'}
            </div>
            {searchResults.length === 0 ? (
              <p className="text-xs text-slate-500">No matching financial records found.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {searchResults.slice(0, 9).map((item) => {
                  const isActive =
                    traceData?.rootId === item._id || traceData?.rootReference === item.reference;
                  return (
                    <button
                      key={`${item.type}-${item._id}`}
                      type="button"
                      onClick={() => handleSelectTrace(item.type, item._id)}
                      className={`text-left p-3 rounded-xl border transition-all text-xs flex items-center justify-between gap-2 ${
                        isActive
                          ? 'border-ocean-500 bg-ocean-50/70'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                            {item.type}
                          </span>
                          <span className="font-mono font-bold text-slate-900 truncate">
                            {item.reference}
                          </span>
                        </div>
                        <div className="text-slate-500 truncate mt-1">
                          {item.partyName} {item.linkedRef ? `· ${item.linkedRef}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold text-slate-900">{formatAED(item.amount)}</div>
                        <div className="text-[10px] text-slate-500">{item.status}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Access Audit Logs Collapsible Panel */}
        {showAuditTab && (
          <div className="card overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center gap-2 bg-slate-50">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Transaction Traceability Access Audit Log
              </h2>
            </div>
            {auditLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No traceability access events recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Accessed At</th>
                      <th className="px-4 py-2.5">Root Type</th>
                      <th className="px-4 py-2.5">Reference</th>
                      <th className="px-4 py-2.5">Integrity Findings</th>
                      <th className="px-4 py-2.5">Accessed By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((log) => (
                      <tr key={log._id} className="hover:bg-slate-50">
                        <td className="px-4 py-2">{formatDateTime(log.accessedAt)}</td>
                        <td className="px-4 py-2 uppercase font-semibold">{log.rootType}</td>
                        <td className="px-4 py-2 font-mono font-bold text-ocean-700">
                          {log.reference}
                        </td>
                        <td className="px-4 py-2">
                          {log.integrityIssueCount > 0 ? (
                            <span className="text-amber-700 font-semibold">
                              {log.integrityIssueCount} warning(s)
                            </span>
                          ) : (
                            <span className="text-emerald-700">Consistent</span>
                          )}
                        </td>
                        <td className="px-4 py-2">
                          {log.accessedBy?.fullName || log.accessedBy?.email || 'User'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Traceability Output */}
        {loadingTrace ? (
          <div className="card p-12">
            <Loader label="Tracing Invoice → Payments → Refunds relationships..." />
          </div>
        ) : traceError ? (
          <div className="card p-8 text-center space-y-2 border border-rose-200 bg-rose-50/40">
            <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
            <h3 className="text-base font-bold text-slate-900">
              {traceError.status === 403 ? 'Unauthorized Access' : 'Unable to Trace Transaction'}
            </h3>
            <p className="text-sm text-slate-600">{traceError.message}</p>
          </div>
        ) : traceData ? (
          <div className="space-y-6">
            {/* Integrity Diagnostics Banner */}
            <div
              className={`card p-4 border ${
                issues.length === 0
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : 'bg-amber-50/70 border-amber-200'
              }`}
            >
              <div className="flex items-start gap-3">
                {issues.length === 0 ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {issues.length === 0
                        ? 'Relationship Integrity Verified'
                        : `${issues.length} Missing or Inconsistent Reference Warning(s) Detected`}
                    </h3>
                    <span className="text-xs font-mono text-slate-600">
                      Root: {traceData.rootType.toUpperCase()} ({traceData.rootReference})
                    </span>
                  </div>
                  {issues.length === 0 ? (
                    <p className="text-xs text-emerald-800">
                      All database foreign keys between Invoice, Payments ({payments.length}), and Refunds ({refunds.length}) match cleanly. Historical records are read-only and unmodified.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-xs text-amber-900">
                      {issues.map((iss, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-white border border-amber-300 shrink-0">
                            {iss.code}
                          </span>
                          <span>{iss.message}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Visual Flow: Invoice -> Payments -> Refunds */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* COLUMN 1: A. INVOICE TRACE */}
              <div className="lg:col-span-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-sky-600" />
                  <span>1. Invoice Record</span>
                </div>

                {inv ? (
                  <div className="card p-5 border-t-4 border-t-sky-600 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <TransactionReferenceLink
                        type="invoice"
                        value={inv.invoiceReference}
                        targetId={inv._id}
                        className="text-base text-marine"
                      />
                      <span className="badge bg-sky-50 text-sky-700 border border-sky-200">
                        {inv.status}
                      </span>
                    </div>

                    <div className="text-xs space-y-1.5 text-slate-600">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>{inv.student?.studentName || '—'}</span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        Student ID: {inv.student?.studentCode || inv.student?.studentId || '—'}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Issued: {formatDateTime(inv.invoiceDate)}</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Invoice Amount</span>
                        <span className="font-bold text-slate-900">
                          {formatAED(inv.invoiceAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Recorded Paid</span>
                        <span className="font-semibold text-emerald-700">
                          {formatAED(inv.amountPaid)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Recorded Refunded</span>
                        <span className="font-semibold text-rose-700">
                          {formatAED(inv.amountRefunded)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Balance Due</span>
                        <span className="font-bold text-amber-700">{formatAED(inv.balanceDue)}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="card p-5 border border-dashed border-amber-300 bg-amber-50/40 text-xs text-amber-900">
                    No linked Invoice record found for this transaction reference.
                  </div>
                )}
              </div>

              {/* Arrow Separator */}
              <div className="hidden lg:flex lg:col-span-1 justify-center pt-12 text-slate-300">
                <ArrowRight className="w-6 h-6" />
              </div>

              {/* COLUMN 2 & 3: B. PAYMENT TRACE -> C. REFUND TRACE */}
              <div className="lg:col-span-7 space-y-4">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>
                    2. Associated Payments ({payments.length}) → 3. Associated Refunds ({refunds.length})
                  </span>
                </div>

                {payments.length === 0 ? (
                  <div className="card p-6 border border-dashed border-slate-200 text-xs text-slate-500">
                    No PaymentTransaction records linked via database foreign keys.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {payments.map((pay) => (
                      <div key={pay._id} className="card p-5 border-l-4 border-l-emerald-500 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <TransactionReferenceLink
                              type="payment"
                              value={pay.paymentReference}
                              targetId={pay._id}
                              className="text-sm"
                            />
                            <span className="text-xs text-slate-500">
                              ({pay.paymentMethod})
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-emerald-700">
                              {formatAED(pay.paymentAmount)}
                            </span>
                            <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {pay.paymentStatus}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600">
                          <div>
                            <span className="text-slate-400">Invoice Ref: </span>
                            <span className="font-mono font-semibold">
                              {pay.relatedInvoiceReference || 'Missing Invoice FK'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">Student: </span>
                            <span>
                              {pay.student?.studentName || '—'}{' '}
                              {pay.student?.studentCode ? `(${pay.student.studentCode})` : ''}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">Date: </span>
                            <span>{formatDateTime(pay.paymentDate)}</span>
                          </div>
                        </div>

                        {/* Nested Refunds linked to this Payment */}
                        {pay.refunds?.length > 0 ? (
                          <div className="pl-4 border-l-2 border-rose-200 space-y-2 pt-1">
                            <div className="text-[11px] font-bold uppercase text-rose-700 flex items-center gap-1">
                              <RefreshCw className="w-3 h-3" />
                              Linked Refunds ({pay.refunds.length})
                            </div>
                            {pay.refunds.map((r) => (
                              <div
                                key={r._id}
                                className="p-3 rounded-xl bg-rose-50/50 border border-rose-200 text-xs space-y-1"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <TransactionReferenceLink
                                    type="refund"
                                    value={r.refundReference}
                                    targetId={r._id}
                                    className="text-rose-700"
                                  />
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-rose-700">
                                      -{formatAED(r.refundAmount)}
                                    </span>
                                    <span className="badge bg-white text-rose-700 border border-rose-200">
                                      {r.refundStatus}
                                    </span>
                                  </div>
                                </div>
                                <div className="text-slate-600">
                                  Reason: <span className="font-medium">{r.refundReason}</span>
                                </div>
                                <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                                  <span>Invoice: {r.originalInvoiceReference || 'Missing'}</span>
                                  <span>Payment: {r.originalPaymentReference || 'Missing'}</span>
                                  <span>Date: {formatDateTime(r.refundDate)}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400 pl-2">
                            No refunds linked to this payment.
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Unlinked or Direct-Invoice-Only Refunds */}
                {unlinkedRefunds.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase text-amber-800">
                      Refunds Without Linked Payment in This Invoice Graph ({unlinkedRefunds.length})
                    </div>
                    {unlinkedRefunds.map((r) => (
                      <div
                        key={r._id}
                        className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 text-xs space-y-1"
                      >
                        <div className="flex justify-between items-center">
                          <TransactionReferenceLink
                            type="refund"
                            value={r.refundReference}
                            targetId={r._id}
                            className="text-rose-700"
                          />
                          <span className="font-bold text-rose-700">
                            -{formatAED(r.refundAmount)} ({r.refundStatus})
                          </span>
                        </div>
                        <div className="text-slate-700">Reason: {r.refundReason}</div>
                        <div className="text-slate-500">
                          Invoice FK: {r.originalInvoiceReference || 'Missing'} · Payment FK:{' '}
                          {r.originalPaymentId || 'Missing'} · Date: {formatDateTime(r.refundDate)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="card p-12 text-center">
            <GitBranch className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800">
              Select a Financial Record to Trace
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Search or pick any Invoice, Payment, or Refund above to visualize its complete Invoice → Payments → Refunds chain.
            </p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

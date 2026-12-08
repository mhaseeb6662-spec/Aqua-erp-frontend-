import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  History,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import AcademyLogo from '../../components/common/AcademyLogo';
import Loader from '../../components/common/Loader';
import { useAuth } from '../../context/AuthContext';
import refundPdfService from '../../services/refundPdfService';
import { formatAED } from '../../utils/currency';

function formatDisplayDate(val) {
  if (!val) return 'Not Available';
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return 'Not Available';
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

function formatDateTime(val) {
  if (!val) return '—';
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parseFilenameFromDisposition(headerVal, fallbackName) {
  if (!headerVal) return fallbackName;
  const match = /filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i.exec(headerVal);
  return match?.[1] || fallbackName;
}

const STATUS_BADGE = {
  Processed: 'bg-emerald-100 text-emerald-700',
  Approved: 'bg-sky-100 text-sky-700',
  Pending: 'bg-amber-100 text-amber-700',
  Rejected: 'bg-rose-100 text-rose-700',
};

export default function RefundPdfDocuments() {
  const { hasPermission } = useAuth();
  const canRegenerate = hasPermission('finance:refunds:manage');

  const [refunds, setRefunds] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState('');

  // Preview & Audit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalTab, setModalTab] = useState('voucher'); // 'voucher' | 'pdf' | 'history'
  const [activeRefund, setActiveRefund] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [versions, setVersions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [pdfBlobUrl, setPdfBlobUrl] = useState('');
  const [loadingPdfStream, setLoadingPdfStream] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await refundPdfService.listRefunds({
        search: search.trim() || undefined,
        status: statusFilter,
      });
      setRefunds(res.data?.data?.refunds || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load refund records');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadList();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadList]);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    };
  }, [pdfBlobUrl]);

  const closeModal = () => {
    if (pdfBlobUrl) {
      URL.revokeObjectURL(pdfBlobUrl);
      setPdfBlobUrl('');
    }
    setModalOpen(false);
    setActiveRefund(null);
    setPreviewData(null);
    setVersions([]);
    setAuditLogs([]);
  };

  const refreshModalDetails = async (refundIdOrObjId) => {
    const res = await refundPdfService.getDetails(refundIdOrObjId);
    const d = res.data?.data || {};
    setPreviewData(d.preview || null);
    setVersions(d.versions || []);
    setAuditLogs(d.auditLogs || []);
  };

  const handleOpenPreview = async (row, initialTab = 'voucher') => {
    setActiveRefund(row);
    setModalTab(initialTab);
    setModalOpen(true);
    setModalLoading(true);
    if (pdfBlobUrl) {
      URL.revokeObjectURL(pdfBlobUrl);
      setPdfBlobUrl('');
    }
    try {
      await refreshModalDetails(row._id);
      if (initialTab === 'pdf') {
        await loadInlinePdfBlob(row._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load refund document preview');
    } finally {
      setModalLoading(false);
    }
  };

  const loadInlinePdfBlob = async (refundIdOrObjId, documentId = undefined) => {
    setLoadingPdfStream(true);
    try {
      const res = await refundPdfService.downloadPdf(refundIdOrObjId, {
        mode: 'preview',
        documentId,
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
      const nextUrl = URL.createObjectURL(blob);
      setPdfBlobUrl(nextUrl);
      await Promise.all([refreshModalDetails(refundIdOrObjId), loadList()]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to render PDF preview');
    } finally {
      setLoadingPdfStream(false);
    }
  };

  const handleGeneratePdf = async (row, regenerate = false) => {
    setActionId(row._id);
    try {
      const res = await refundPdfService.generatePdf(row._id, { regenerate });
      toast.success(res.data?.message || 'Refund PDF generated successfully');
      await loadList();
      if (modalOpen && activeRefund?._id === row._id) {
        await refreshModalDetails(row._id);
        if (modalTab === 'pdf') {
          await loadInlinePdfBlob(row._id);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate refund PDF');
    } finally {
      setActionId('');
    }
  };

  const handleDownloadPdf = async (row, documentId = undefined, explicitFileName = '') => {
    setActionId(row._id);
    try {
      const res = await refundPdfService.downloadPdf(row._id, {
        mode: 'download',
        documentId,
      });
      const fallback = explicitFileName || row.latestDocument?.fileName || `refund-${row.refundId || row._id}.pdf`;
      const filename = parseFilenameFromDisposition(res.headers['content-disposition'], fallback);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', filename);
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${filename}`);
      await loadList();
      if (modalOpen && activeRefund?._id === row._id) {
        await refreshModalDetails(row._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to download refund PDF');
    } finally {
      setActionId('');
    }
  };

  const totalCount = refunds.length;
  const generatedCount = refunds.filter((r) => r.hasDocument).length;
  const pendingCount = totalCount - generatedCount;
  const totalDownloads = refunds.reduce((s, r) => s + Number(r.totalDownloads || 0), 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/finance/refunds"
              className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Refund Management
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <FileText className="w-6 h-6 text-primary-600" />
              Individual Refund PDF Documents
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Generate, preview, version, and securely download official individual PDF vouchers for existing refund records without altering financial history.
            </p>
          </div>
          <button
            type="button"
            onClick={loadList}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <RefreshCw className={`w-4 h-4 text-primary-600 ${loading ? 'animate-spin' : ''}`} />
            Refresh Registry
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Refund Records
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{totalCount}</div>
          </div>
          <div className="card">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              PDFs Generated
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">{generatedCount}</div>
          </div>
          <div className="card">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-600">
              Awaiting Generation
            </div>
            <div className="text-2xl font-bold text-amber-700 mt-1">{pendingCount}</div>
          </div>
          <div className="card">
            <div className="text-xs font-semibold uppercase tracking-wider text-primary-600">
              Tracked Downloads
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{totalDownloads}</div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="card flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Refund ID (REF-...), student name/code, invoice ref, payment ref, or reason..."
              className="input-field pl-9 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field sm:w-48 text-sm"
          >
            <option value="all">All Refund Statuses</option>
            <option value="Processed">Processed</option>
            <option value="Approved">Approved</option>
            <option value="Pending">Pending</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        {/* Refunds Document Registry Table */}
        {loading ? (
          <div className="card py-14">
            <Loader />
          </div>
        ) : refunds.length === 0 ? (
          <div className="card py-14 text-center">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-base font-semibold text-slate-800">No Refund Records Found</h3>
            <p className="text-sm text-slate-500 mt-1">
              No accessible refund transactions matched your current search or filter.
            </p>
          </div>
        ) : (
          <div className="card p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3.5">Refund Ref / Date</th>
                    <th className="px-4 py-3.5">Student Name &amp; ID</th>
                    <th className="px-4 py-3.5">Invoice / Payment Ref</th>
                    <th className="px-4 py-3.5">Amount &amp; Status</th>
                    <th className="px-4 py-3.5">PDF Document</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {refunds.map((row) => {
                    const busy = actionId === row._id;
                    return (
                      <tr key={row._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-mono font-bold text-slate-900">{row.refundId}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {formatDisplayDate(row.refundDate)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-semibold text-slate-800">{row.studentName}</div>
                          <div className="text-xs font-mono text-slate-500 mt-0.5">
                            ID: {row.studentId}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top text-xs">
                          <div className="font-mono text-slate-700">
                            Inv: {row.invoiceNumber}
                          </div>
                          <div className="font-mono text-slate-500 mt-0.5">
                            Pay: {row.paymentReference}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-bold text-rose-600">
                            -{formatAED(row.amount)}
                          </div>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              STATUS_BADGE[row.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          {row.hasDocument && row.latestDocument ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="w-3 h-3" />
                                v{row.latestDocument.version} Ready
                              </span>
                              <div
                                className="text-[11px] font-mono text-slate-500 truncate max-w-[180px]"
                                title={row.latestDocument.fileName}
                              >
                                {row.latestDocument.fileName}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {row.totalDownloads} download{row.totalDownloads === 1 ? '' : 's'}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                              <Clock className="w-3 h-3" /> Not Generated
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {!row.hasDocument ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleGeneratePdf(row, false)}
                                className="px-2.5 py-1.5 rounded-lg bg-primary-600 text-white hover:bg-primary-700 text-xs font-medium inline-flex items-center gap-1"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                Generate PDF
                              </button>
                            ) : (
                              canRegenerate && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleGeneratePdf(row, true)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1"
                                  title="Create a new versioned PDF document without overwriting previous files"
                                >
                                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                                  Regenerate
                                </button>
                              )
                            )}

                            <button
                              type="button"
                              onClick={() => handleOpenPreview(row, 'voucher')}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5 text-primary-600" />
                              Preview
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDownloadPdf(row)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-medium inline-flex items-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Refund PDF Preview, Embedded PDF Viewer & Audit History Modal */}
        {modalOpen && activeRefund && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
            <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
              {/* Modal Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-slate-50">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-primary-600" />
                    Refund Document — {activeRefund.refundId}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Authoritative database record view, rendered PDF stream preview, and version audit trail.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {canRegenerate && (
                    <button
                      type="button"
                      disabled={actionId === activeRefund._id}
                      onClick={() => handleGeneratePdf(activeRefund, versions.length > 0)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {versions.length > 0 ? 'Regenerate New Version' : 'Generate PDF'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={actionId === activeRefund._id}
                    onClick={() => handleDownloadPdf(activeRefund)}
                    className="px-3 py-1.5 rounded-lg bg-primary-600 text-white hover:bg-primary-700 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Modal Sub-Tabs */}
              <div className="flex items-center gap-2 px-6 py-2.5 border-b border-slate-200 bg-white text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setModalTab('voucher')}
                  className={`px-3 py-1.5 rounded-lg ${
                    modalTab === 'voucher'
                      ? 'bg-primary-50 text-primary-700 border border-primary-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Branded Voucher Preview
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalTab('pdf');
                    if (!pdfBlobUrl) loadInlinePdfBlob(activeRefund._id);
                  }}
                  className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 ${
                    modalTab === 'pdf'
                      ? 'bg-primary-50 text-primary-700 border border-primary-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Live Binary PDF Preview
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('history')}
                  className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 ${
                    modalTab === 'history'
                      ? 'bg-primary-50 text-primary-700 border border-primary-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  Versions ({versions.length}) &amp; Download History ({auditLogs.length})
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto flex-1 bg-slate-50/40">
                {modalLoading ? (
                  <div className="py-16">
                    <Loader />
                  </div>
                ) : !previewData ? (
                  <div className="py-12 text-center text-sm text-rose-600 flex flex-col items-center gap-2">
                    <AlertCircle className="w-6 h-6" />
                    Unable to load refund document data.
                  </div>
                ) : modalTab === 'voucher' ? (
                  /* Structured Branded Voucher Preview matching ReceiptDocument aesthetics */
                  <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-xs p-8 space-y-6">
                    {/* Branded Company Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-primary-600">
                          {previewData.documentTitle}
                        </div>
                        <h3 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                          {previewData.company?.name || 'Aqua Fishing Academy'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          {previewData.company?.address} | TRN: {previewData.company?.trn}
                        </p>
                        <p className="text-xs text-slate-500">
                          {previewData.company?.phone} | {previewData.company?.email}
                          {previewData.company?.branchName
                            ? ` | Branch: ${previewData.company.branchName}`
                            : ''}
                        </p>
                      </div>
                      <AcademyLogo variant="invoice" className="h-14 w-auto object-contain" />
                    </div>

                    {/* Reference & Student Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                      <div className="space-y-2.5 bg-slate-50 rounded-xl p-4 border border-slate-100">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Refund Reference Details
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Refund Ref #:</span>
                          <span className="font-mono font-bold text-slate-900">
                            {previewData.refundReference}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Refund Date:</span>
                          <span className="font-medium text-slate-900">
                            {formatDisplayDate(previewData.refundDate)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Refund Status:</span>
                          <span className="font-semibold text-slate-900">
                            {previewData.refundStatus}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2.5 bg-slate-50 rounded-xl p-4 border border-slate-100">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Student &amp; Linked Records
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Student Name:</span>
                          <span className="font-bold text-slate-900">{previewData.studentName}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Student ID:</span>
                          <span className="font-mono font-semibold text-slate-800">
                            {previewData.studentId}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Original Invoice Ref:</span>
                          <span className="font-mono font-semibold text-slate-800">
                            {previewData.originalInvoiceRef}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Original Payment Ref:</span>
                          <span className="font-mono font-semibold text-slate-800">
                            {previewData.originalPaymentRef}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Financial Amount Summary */}
                    <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-rose-700">
                          Confirmed Refund Amount
                        </div>
                        <div className="text-3xl font-extrabold text-rose-700 mt-1">
                          {formatAED(previewData.refundAmount)}
                        </div>
                      </div>
                      <div className="text-xs text-slate-600 space-y-1 sm:text-right">
                        <div>
                          Original Payment Amount:{' '}
                          <span className="font-semibold text-slate-900">
                            {previewData.originalPaymentAmount !== null
                              ? formatAED(previewData.originalPaymentAmount)
                              : 'Not Available'}
                          </span>
                        </div>
                        <div>
                          Payment Method:{' '}
                          <span className="font-semibold text-slate-900">
                            {previewData.paymentMethod || 'Not Recorded'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Refund Reason & Authorized Remarks */}
                    <div className="space-y-4 text-sm">
                      <div className="p-4 rounded-xl border border-slate-200 bg-white">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Refund Reason
                        </div>
                        <p className="text-slate-800">{previewData.refundReason}</p>
                      </div>

                      <div className="p-4 rounded-xl border border-slate-200 bg-white">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Authorized Remarks
                        </div>
                        {previewData.authorizedBy && (
                          <div className="text-xs font-semibold text-slate-700 mb-1">
                            Processed / Authorized By: {previewData.authorizedBy}
                          </div>
                        )}
                        <p className="text-slate-700 text-xs">
                          {previewData.authorizedRemarks || 'None recorded in system audit logs.'}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : modalTab === 'pdf' ? (
                  /* Native Live Binary PDF Preview iframe */
                  <div className="bg-white rounded-xl border border-slate-200 overflow-hidden h-[62vh] flex flex-col">
                    {loadingPdfStream ? (
                      <div className="flex-1 flex items-center justify-center">
                        <Loader />
                      </div>
                    ) : pdfBlobUrl ? (
                      <iframe
                        src={pdfBlobUrl}
                        title={`Refund PDF ${activeRefund.refundId}`}
                        className="w-full h-full border-0"
                      />
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                        <FileText className="w-10 h-10 text-slate-300 mb-2" />
                        <p className="text-sm text-slate-600 mb-3">
                          Click below to render the live binary PDF stream for this refund.
                        </p>
                        <button
                          type="button"
                          onClick={() => loadInlinePdfBlob(activeRefund._id)}
                          className="btn-primary text-xs px-4 py-2"
                        >
                          Load PDF Preview
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Versions & Download History */
                  <div className="space-y-6">
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-500">
                        Stored PDF Document Versions ({versions.length})
                      </div>
                      {versions.length === 0 ? (
                        <div className="p-6 text-sm text-slate-500 text-center">
                          No PDF generated yet for this refund. Click Generate PDF or Download PDF to create v1.
                        </div>
                      ) : (
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                            <tr>
                              <th className="px-4 py-2.5">Version</th>
                              <th className="px-4 py-2.5">Document No.</th>
                              <th className="px-4 py-2.5">Unique Filename</th>
                              <th className="px-4 py-2.5">Generated At</th>
                              <th className="px-4 py-2.5">Downloads</th>
                              <th className="px-4 py-2.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {versions.map((v) => (
                              <tr key={v._id}>
                                <td className="px-4 py-2.5 font-semibold">
                                  v{v.version}{' '}
                                  {v.isLatest && (
                                    <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px]">
                                      Latest
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-2.5 font-mono">{v.documentNumber}</td>
                                <td className="px-4 py-2.5 font-mono text-slate-600">{v.fileName}</td>
                                <td className="px-4 py-2.5 text-slate-500">
                                  {formatDateTime(v.generatedAt)}
                                </td>
                                <td className="px-4 py-2.5 font-semibold">{v.downloadCount || 0}</td>
                                <td className="px-4 py-2.5 text-right space-x-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setModalTab('pdf');
                                      loadInlinePdfBlob(activeRefund._id, v._id);
                                    }}
                                    className="text-primary-600 hover:underline font-semibold"
                                  >
                                    Preview
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadPdf(activeRefund, v._id, v.fileName)}
                                    className="text-emerald-600 hover:underline font-semibold"
                                  >
                                    Download
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-500">
                        Security &amp; Download Audit Log ({auditLogs.length})
                      </div>
                      {auditLogs.length === 0 ? (
                        <div className="p-6 text-sm text-slate-500 text-center">
                          No access, preview, or download events logged yet.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                          {auditLogs.map((log) => (
                            <div
                              key={log._id}
                              className="px-4 py-2.5 flex items-start justify-between gap-4 text-xs"
                            >
                              <div>
                                <div className="font-semibold text-slate-800">
                                  {log.action}{' '}
                                  <span className="font-normal text-slate-500">
                                    by {log.performedByName} ({log.performedByRole || 'user'})
                                  </span>
                                </div>
                                <div className="text-slate-500 mt-0.5">{log.notes}</div>
                              </div>
                              <div className="text-slate-400 shrink-0">
                                {formatDateTime(log.createdAt)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import html2pdf from 'html2pdf.js';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import AcademyLogo from '../../components/common/AcademyLogo';
import manualInvoiceService from '../../services/manualInvoiceService';
import taxManagementService from '../../services/taxManagementService';
import portalService from '../../services/portalService';
import { formatAED } from '../../utils/currency';

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `MANINV-${crypto.randomUUID()}`;
  }
  return `MANINV-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function toCents(n) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 100) : 0;
}

function fromCents(cents) {
  return Math.round(cents) / 100;
}

export default function ManualInvoiceCreate() {
  const [config, setConfig] = useState({
    defaultTaxRate: 5,
    taxLabel: 'UAE VAT (5%)',
    approvedTaxRates: [0, 5],
    currency: 'AED',
    invoicePrefix: 'AFA-',
    suggestedInvoiceNumber: '',
    paymentTermsOptions: ['Due on Receipt', 'Net 7 Days', 'Net 15 Days', 'Net 30 Days'],
  });
  const [loadingInit, setLoadingInit] = useState(true);

  // Student search & selection
  const [studentQuery, setStudentQuery] = useState('');
  const [studentResults, setStudentResults] = useState([]);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loadingStudentDetail, setLoadingStudentDetail] = useState(false);

  // Programs & Branches
  const [programs, setPrograms] = useState([]);
  const [branches, setBranches] = useState([]);
  const [selectedProgramToAdd, setSelectedProgramToAdd] = useState('');

  // Invoice header fields
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [issuedDate, setIssuedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  );
  const [paymentTerms, setPaymentTerms] = useState('Net 15 Days');
  const [branchId, setBranchId] = useState('');
  const [taxRate, setTaxRate] = useState(5);
  const [taxConfigs, setTaxConfigs] = useState([]);
  const [selectedTaxConfigId, setSelectedTaxConfigId] = useState('');
  const [isTaxExempt, setIsTaxExempt] = useState(false);
  const [exemptionReason, setExemptionReason] = useState('');
  const [invoiceDiscount, setInvoiceDiscount] = useState('0');
  const [notes, setNotes] = useState('Thank you for choosing Aqua Fishing Academy.');
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());

  // Line items
  const [lineItems, setLineItems] = useState([
    {
      id: 1,
      item: '',
      description: '',
      quantity: 1,
      unitPrice: '',
      program: '',
    },
  ]);

  // Preview & Saved states
  const [previewData, setPreviewData] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdInvoice, setCreatedInvoice] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    Promise.all([
      manualInvoiceService.getConfig(),
      manualInvoiceService.getPrograms(),
      portalService.getBranches(),
      manualInvoiceService.searchStudents({ limit: 20 }),
      taxManagementService.getConfigs({ status: 'Active' }).catch(() => ({ data: { data: { configurations: [] } } })),
    ])
      .then(([cfgRes, progRes, brRes, stuRes, taxRes]) => {
        const cfg = cfgRes.data?.data;
        if (cfg) {
          setConfig(cfg);
          setTaxRate(cfg.defaultTaxRate ?? 5);
          setInvoiceNumber(cfg.suggestedInvoiceNumber || '');
        }
        setPrograms(progRes.data?.data?.programs || []);
        setBranches(brRes.data?.data || []);
        setStudentResults(stuRes.data?.data?.students || []);
        const taxList = taxRes?.data?.data?.configurations || [];
        setTaxConfigs(taxList);
      })
      .catch(() => {
        toast.error('Failed to initialize manual invoice settings');
      })
      .finally(() => setLoadingInit(false));
  }, []);

  const handleStudentSearch = useCallback(async (q) => {
    setSearchingStudents(true);
    try {
      const res = await manualInvoiceService.searchStudents({
        search: q.trim() || undefined,
        limit: 25,
      });
      setStudentResults(res.data?.data?.students || []);
    } catch {
      // keep existing results
    } finally {
      setSearchingStudents(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!loadingInit) {
        handleStudentSearch(studentQuery);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [studentQuery, loadingInit, handleStudentSearch]);

  const handleSelectStudent = async (stu) => {
    setSelectedStudent(stu);
    if (stu.branch?._id) setBranchId(stu.branch._id);
    setLoadingStudentDetail(true);
    try {
      const res = await manualInvoiceService.getStudentDetails(stu._id);
      const detailed = res.data?.data?.student;
      if (detailed) {
        setSelectedStudent(detailed);
        if (detailed.branch?._id) setBranchId(detailed.branch._id);
      }
    } catch {
      // keep initial student summary
    } finally {
      setLoadingStudentDetail(false);
    }
  };

  const handleAddProgramItem = () => {
    if (!selectedProgramToAdd) return;
    const prog = programs.find((p) => String(p._id) === String(selectedProgramToAdd));
    if (!prog) return;

    setLineItems((prev) => {
      const hasOnlyBlank =
        prev.length === 1 && !prev[0].item.trim() && !prev[0].unitPrice;
      const newRow = {
        id: Date.now() + Math.random(),
        item: prog.title,
        description: `${prog.category || 'Academy Program'}${prog.code ? ` (${prog.code})` : ''}`,
        quantity: 1,
        unitPrice: String(prog.price ?? 0),
        program: prog._id,
      };
      return hasOnlyBlank ? [newRow] : [...prev, newRow];
    });
    setSelectedProgramToAdd('');
  };

  const handleAddBlankItem = () => {
    setLineItems((prev) => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        item: '',
        description: '',
        quantity: 1,
        unitPrice: '',
        program: '',
      },
    ]);
  };

  const handleItemChange = (rowId, field, value) => {
    setLineItems((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveItem = (rowId) => {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== rowId) : prev));
  };

  const effectiveTaxRate = isTaxExempt ? 0 : Number(taxRate || 0);

  // Authoritative client-side mirror of backend integer-cent math
  const totals = useMemo(() => {
    let subtotalCents = 0;
    const enrichedItems = lineItems.map((it) => {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const unitCents = toCents(it.unitPrice);
      const baseCents = Math.round(qty * unitCents);
      subtotalCents += baseCents;
      const taxCents = Math.round((baseCents * effectiveTaxRate) / 100);
      return {
        ...it,
        lineSubtotal: fromCents(baseCents),
        lineTax: fromCents(taxCents),
        lineTotal: fromCents(baseCents + taxCents),
      };
    });

    const discountCents = Math.min(subtotalCents, Math.max(0, toCents(invoiceDiscount)));
    const netExclTaxCents = Math.max(0, subtotalCents - discountCents);
    const taxCents = Math.round((netExclTaxCents * effectiveTaxRate) / 100);
    const finalTotalCents = netExclTaxCents + taxCents;

    return {
      enrichedItems,
      subtotal: fromCents(subtotalCents),
      discount: fromCents(discountCents),
      totalExcludingTax: fromCents(netExclTaxCents),
      taxAmount: fromCents(taxCents),
      totalAmount: fromCents(finalTotalCents),
    };
  }, [lineItems, effectiveTaxRate, invoiceDiscount]);

  const buildPayload = () => ({
    studentId: selectedStudent?._id,
    customInvoiceNumber: invoiceNumber.trim() || undefined,
    issuedDate,
    dueDate,
    paymentTerms,
    branchId: branchId || undefined,
    ...(selectedTaxConfigId ? { taxConfigId: selectedTaxConfigId } : {}),
    isTaxExempt,
    ...(isTaxExempt ? { exemptionReason: exemptionReason.trim() } : {}),
    taxRate: effectiveTaxRate,
    discount: Number(invoiceDiscount) || 0,
    notes: notes.trim(),
    lineItems: lineItems.map((it) => ({
      item: it.item.trim(),
      description: it.description.trim(),
      quantity: Number(it.quantity) || 1,
      unitPrice: Number(it.unitPrice) || 0,
      ...(it.program ? { program: it.program } : {}),
    })),
    expectedSubtotal: totals.subtotal,
    expectedTaxAmount: totals.taxAmount,
    expectedTotalAmount: totals.totalAmount,
    idempotencyKey,
  });

  const validateBeforeRequest = () => {
    if (!selectedStudent?._id) {
      toast.error('Please search and select an existing student.');
      return false;
    }
    if (lineItems.some((it) => !it.item.trim() || Number(it.unitPrice) < 0 || it.unitPrice === '')) {
      toast.error('Every invoice item must have a valid title and unit price.');
      return false;
    }
    if (totals.subtotal <= 0) {
      toast.error('Invoice subtotal must be greater than zero.');
      return false;
    }
    if (dueDate && issuedDate && dueDate < issuedDate) {
      toast.error('Due date cannot be earlier than the invoice date.');
      return false;
    }
    return true;
  };

  const handlePreview = async () => {
    if (!validateBeforeRequest()) return;
    setLoadingPreview(true);
    try {
      const res = await manualInvoiceService.previewInvoice(buildPayload());
      setPreviewData(res.data?.data?.preview || null);
      setShowPreviewModal(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to generate invoice preview.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !validateBeforeRequest()) return;

    setSubmitting(true);
    try {
      const res = await manualInvoiceService.createManualInvoice(buildPayload());
      const inv = res.data?.data?.invoice;
      setCreatedInvoice(inv);
      setShowPreviewModal(false);
      toast.success(`Manual invoice ${inv.invoiceNumber} created and saved!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create manual invoice.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!createdInvoice || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const element = document.getElementById('manual-invoice-printable');
      if (element) {
        await html2pdf()
          .set({
            margin: [0.4, 0.4, 0.4, 0.4],
            filename: `invoice-${createdInvoice.invoiceNumber}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' },
          })
          .from(element)
          .save();
        toast.success('Invoice PDF downloaded.');
      } else {
        const res = await manualInvoiceService.downloadInvoicePdf(createdInvoice._id);
        const blob = new Blob([res.data], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.setAttribute('download', `invoice-${createdInvoice.invoiceNumber}.pdf`);
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch {
      // Fallback to server-generated PDF endpoint if html2pdf fails
      try {
        const res = await manualInvoiceService.downloadInvoicePdf(createdInvoice._id);
        const blob = new Blob([res.data], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.setAttribute('download', `invoice-${createdInvoice.invoiceNumber}.pdf`);
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        toast.success('Invoice PDF downloaded.');
      } catch (err2) {
        toast.error(err2.response?.data?.message || 'Could not generate invoice PDF.');
      }
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleResetForNew = async () => {
    setCreatedInvoice(null);
    setPreviewData(null);
    setSelectedStudent(null);
    setLineItems([{ id: Date.now(), item: '', description: '', quantity: 1, unitPrice: '', program: '' }]);
    setInvoiceDiscount('0');
    setNotes('Thank you for choosing Aqua Fishing Academy.');
    setIdempotencyKey(generateIdempotencyKey());
    try {
      const res = await manualInvoiceService.getConfig();
      if (res.data?.data?.suggestedInvoiceNumber) {
        setInvoiceNumber(res.data.data.suggestedInvoiceNumber);
      }
    } catch {
      // ignore
    }
  };

  if (loadingInit) {
    return (
      <DashboardLayout>
        <div className="py-16">
          <Loader />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/finance/invoices"
              className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Invoice Management
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <FileText className="w-6 h-6 text-primary-600" />
              Manual Invoice Creation
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Issue a validated manual student invoice using existing student, program, and approved tax records.
            </p>
          </div>

          {createdInvoice && (
            <button
              type="button"
              onClick={handleResetForNew}
              className="btn-primary text-sm inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Create Another Invoice
            </button>
          )}
        </div>

        {/* Post-creation Saved Invoice & PDF View */}
        {createdInvoice ? (
          <div className="space-y-4">
            <div className="card p-4 bg-emerald-50 border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-emerald-900">
                    Invoice {createdInvoice.invoiceNumber} Saved Successfully
                  </h2>
                  <p className="text-xs text-emerald-700 mt-0.5">
                    This invoice is now live in Invoice Management and linked to {createdInvoice.student?.fullName || createdInvoice.customer?.fullName}.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf}
                  className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4 text-rose-600" />
                  {downloadingPdf ? 'Generating PDF...' : 'Download PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  Print
                </button>
                <Link
                  to="/finance/invoices"
                  className="btn-primary text-sm inline-flex items-center gap-1.5"
                >
                  View in Invoices List
                </Link>
              </div>
            </div>

            <div id="manual-invoice-printable" className="card p-8 bg-white space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-6">
                <div className="space-y-1">
                  <AcademyLogo />
                  <p className="text-xs text-slate-500 pt-1">
                    Aqua Fishing Hub ERP • Tax Invoice
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Invoice Number
                  </p>
                  <p className="text-xl font-bold font-mono text-slate-900">
                    {createdInvoice.invoiceNumber}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Issued: {new Date(createdInvoice.issuedDate).toLocaleDateString()} • Due:{' '}
                    {new Date(createdInvoice.dueDate).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Bill To</p>
                  <p className="font-semibold text-slate-900">
                    {createdInvoice.student?.fullName || createdInvoice.customer?.fullName}
                  </p>
                  {createdInvoice.student?.studentCode && (
                    <p className="text-xs text-slate-600 font-mono">
                      Student ID: {createdInvoice.student.studentCode}
                    </p>
                  )}
                  <p className="text-xs text-slate-600">
                    {createdInvoice.student?.email || createdInvoice.customer?.email || ''}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Details</p>
                  <p className="text-xs text-slate-700">
                    Status: <span className="font-semibold">{createdInvoice.status}</span>
                  </p>
                  <p className="text-xs text-slate-700">
                    Terms: {createdInvoice.paymentTerms || 'Net 15 Days'}
                  </p>
                  {createdInvoice.branch?.name && (
                    <p className="text-xs text-slate-700">Branch: {createdInvoice.branch.name}</p>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-semibold">Item / Description</th>
                      <th className="px-4 py-2.5 text-center font-semibold">Qty</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Unit Price</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Tax</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(createdInvoice.lineItems || []).map((it, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-slate-900">{it.item}</p>
                          {it.description && (
                            <p className="text-xs text-slate-500">{it.description}</p>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-center">{it.quantity}</td>
                        <td className="px-4 py-2.5 text-right">{formatAED(it.unitPrice)}</td>
                        <td className="px-4 py-2.5 text-right">{formatAED(it.taxAmount || 0)}</td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          {formatAED(it.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row justify-between gap-4 pt-2 border-t border-slate-200">
                <div className="text-xs text-slate-600 max-w-md">
                  <p className="font-semibold text-slate-800 mb-1">Notes</p>
                  <p>{createdInvoice.notes}</p>
                </div>
                <div className="w-full sm:w-64 space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatAED(createdInvoice.subtotal)}</span>
                  </div>
                  {Number(createdInvoice.discount || 0) > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Discount</span>
                      <span>- {formatAED(createdInvoice.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({createdInvoice.taxRate}% VAT)</span>
                    <span>{formatAED(createdInvoice.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base text-slate-900 pt-2 border-t border-slate-200">
                    <span>Final Invoice Total</span>
                    <span>{formatAED(createdInvoice.totalAmount)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Section 1: Student Search & Existing Information */}
            <div className="card p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-primary-600" />
                1. Search &amp; Select Existing Student
              </h2>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      placeholder="Search existing student by name, code, email, or phone..."
                      className="input-field pl-9 text-sm"
                    />
                  </div>

                  <div className="border border-slate-200 rounded-lg max-h-52 overflow-y-auto divide-y divide-slate-100">
                    {searchingStudents ? (
                      <p className="p-3 text-xs text-slate-500">Searching students...</p>
                    ) : studentResults.length === 0 ? (
                      <p className="p-3 text-xs text-slate-500">
                        No matching existing students found.
                      </p>
                    ) : (
                      studentResults.map((stu) => {
                        const isSelected = String(selectedStudent?._id) === String(stu._id);
                        return (
                          <button
                            key={stu._id}
                            type="button"
                            onClick={() => handleSelectStudent(stu)}
                            className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between text-xs transition-colors ${
                              isSelected ? 'bg-primary-50 border-l-4 border-l-primary-600' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div>
                              <p className="font-semibold text-slate-900">{stu.fullName}</p>
                              <p className="text-slate-500">
                                {stu.studentCode ? `${stu.studentCode} • ` : ''}
                                {stu.email || stu.phone || 'No contact'}
                              </p>
                            </div>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                              {isSelected ? 'Selected' : 'Select'}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Selected Student Info Card */}
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70">
                  {loadingStudentDetail ? (
                    <p className="text-xs text-slate-500">Retrieving student information...</p>
                  ) : !selectedStudent ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-6">
                      <UserCheck className="w-8 h-8 text-slate-300 mb-2" />
                      <p className="text-sm font-medium text-slate-700">No Student Selected</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Select a student from the list to retrieve their ERP billing information.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-slate-900">
                          {selectedStudent.fullName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-medium">
                          Verified Student
                        </span>
                      </div>
                      <p className="text-slate-600">
                        Code: <strong className="font-mono">{selectedStudent.studentCode || '—'}</strong>
                      </p>
                      <p className="text-slate-600">Email: {selectedStudent.email || '—'}</p>
                      <p className="text-slate-600">Phone: {selectedStudent.phone || '—'}</p>
                      <p className="text-slate-600">Branch: {selectedStudent.branchName || 'Main Branch'}</p>
                      {selectedStudent.parentInfo && (
                        <p className="text-slate-600 pt-1 border-t border-slate-200">
                          Billing Guardian: <strong>{selectedStudent.parentInfo.fullName}</strong>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: Invoice Details & Numbering */}
            <div className="card p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                2. Invoice Metadata &amp; Dates
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Invoice Number
                  </label>
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="AFA-XXXXXX"
                    className="input-field font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Invoice Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Due Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Payment Terms
                  </label>
                  <select
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    className="input-field text-sm"
                  >
                    {(config.paymentTermsOptions || ['Net 15 Days']).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Branch
                  </label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="input-field text-sm"
                  >
                    <option value="">Default / Main Branch</option>
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 3: Programs & Line Items */}
            <div className="card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-primary-600" />
                  3. Invoice Items &amp; Existing Programs
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedProgramToAdd}
                    onChange={(e) => setSelectedProgramToAdd(e.target.value)}
                    className="input-field text-sm max-w-xs"
                  >
                    <option value="">Select Existing Program...</option>
                    {programs.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.title} — {formatAED(p.price)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddProgramItem}
                    disabled={!selectedProgramToAdd}
                    className="px-3 py-2 rounded-lg border border-primary-600 text-primary-700 hover:bg-primary-50 text-xs font-semibold disabled:opacity-40"
                  >
                    + Add Program Item
                  </button>
                  <button
                    type="button"
                    onClick={handleAddBlankItem}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                  >
                    + Custom Item
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-left font-semibold">Item Title</th>
                      <th className="px-3 py-2.5 text-left font-semibold">Description</th>
                      <th className="px-3 py-2.5 text-center font-semibold w-20">Qty</th>
                      <th className="px-3 py-2.5 text-right font-semibold w-32">Unit Price</th>
                      <th className="px-3 py-2.5 text-right font-semibold w-32">Amount (Incl. Tax)</th>
                      <th className="px-3 py-2.5 text-center font-semibold w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {totals.enrichedItems.map((it) => (
                      <tr key={it.id}>
                        <td className="p-2.5">
                          <input
                            type="text"
                            required
                            value={it.item}
                            onChange={(e) => handleItemChange(it.id, 'item', e.target.value)}
                            placeholder="Item or Program Name"
                            className="input-field text-sm"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="text"
                            value={it.description}
                            onChange={(e) => handleItemChange(it.id, 'description', e.target.value)}
                            placeholder="Description / details"
                            className="input-field text-sm"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={it.quantity}
                            onChange={(e) => handleItemChange(it.id, 'quantity', e.target.value)}
                            className="input-field text-sm text-center"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={it.unitPrice}
                            onChange={(e) => handleItemChange(it.id, 'unitPrice', e.target.value)}
                            placeholder="0.00"
                            className="input-field text-sm text-right"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                          {formatAED(it.lineTotal)}
                        </td>
                        <td className="p-2.5 text-center">
                          <button
                            type="button"
                            disabled={lineItems.length <= 1}
                            onClick={() => handleRemoveItem(it.id)}
                            className="text-slate-400 hover:text-rose-600 disabled:opacity-30 p-1"
                            title="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals & Tax Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Invoice Description / Notes
                  </label>
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Additional invoice notes or instructions..."
                    className="input-field text-sm"
                  />
                </div>

                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between text-slate-700">
                    <span>Subtotal</span>
                    <span className="font-semibold">{formatAED(totals.subtotal)}</span>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <label className="text-slate-700 text-xs">Discount (AED)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={invoiceDiscount}
                      onChange={(e) => setInvoiceDiscount(e.target.value)}
                      className="input-field text-sm text-right w-32 py-1"
                    />
                  </div>

                  <div className="flex items-center justify-between text-slate-700 text-xs">
                    <span>Taxable Amount</span>
                    <span className="font-medium">{formatAED(totals.totalExcludingTax)}</span>
                  </div>

                  {taxConfigs.length > 0 ? (
                    <div className="flex items-center justify-between gap-4">
                      <label className="text-slate-700 text-xs">Tax Configuration</label>
                      <select
                        value={selectedTaxConfigId}
                        onChange={(e) => {
                          const cid = e.target.value;
                          setSelectedTaxConfigId(cid);
                          const matched = taxConfigs.find((c) => c._id === cid);
                          if (matched) setTaxRate(Number(matched.taxRate));
                          else setTaxRate(config.defaultTaxRate ?? 5);
                        }}
                        className="input-field text-xs w-48 py-1"
                      >
                        <option value="">Default Setting ({config.defaultTaxRate ?? 5}%)</option>
                        {taxConfigs.map((tc) => (
                          <option key={tc._id} value={tc._id}>
                            {tc.taxName} ({tc.taxCode} — {tc.taxRate}%)
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <label className="text-slate-700 text-xs">
                        Approved Tax Setting ({config.taxLabel})
                      </label>
                      <select
                        value={taxRate}
                        onChange={(e) => setTaxRate(Number(e.target.value))}
                        className="input-field text-sm w-36 py-1"
                      >
                        {(config.approvedTaxRates || [5, 0]).map((rate) => (
                          <option key={rate} value={rate}>
                            {rate === 0 ? '0% (Tax Exempt)' : `${rate}% UAE VAT`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isTaxExempt}
                        onChange={(e) => setIsTaxExempt(e.target.checked)}
                      />
                      Apply Approved Tax Exemption (0%)
                    </label>
                    {isTaxExempt && (
                      <input
                        type="text"
                        value={exemptionReason}
                        onChange={(e) => setExemptionReason(e.target.value)}
                        placeholder="Required: Exemption reason..."
                        className="input-field text-xs py-1"
                      />
                    )}
                  </div>

                  <div className="flex items-center justify-between text-slate-700">
                    <span>Tax Amount ({effectiveTaxRate}%)</span>
                    <span className="font-semibold">{formatAED(totals.taxAmount)}</span>
                  </div>

                  <div className="flex items-center justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-300">
                    <span>Final Invoice Amount</span>
                    <span className="text-primary-700">{formatAED(totals.totalAmount)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handlePreview}
                disabled={loadingPreview || submitting}
                className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold inline-flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                {loadingPreview ? 'Calculating Preview...' : 'Preview Invoice'}
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submitting ? 'Creating Invoice...' : 'Confirm & Create Manual Invoice'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Authoritative Backend Preview Modal */}
      {showPreviewModal && previewData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                Invoice Preview — {previewData.invoiceNumber}
              </h2>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="flex justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Student</p>
                  <p className="font-semibold text-slate-900">{previewData.student?.fullName}</p>
                  <p className="text-xs text-slate-500">{previewData.student?.email}</p>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <p>Invoice Date: {new Date(previewData.issuedDate).toLocaleDateString()}</p>
                  <p>Due Date: {new Date(previewData.dueDate).toLocaleDateString()}</p>
                  <p>Terms: {previewData.paymentTerms}</p>
                </div>
              </div>

              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Item</th>
                    <th className="px-3 py-2 text-center">Qty</th>
                    <th className="px-3 py-2 text-right">Unit</th>
                    <th className="px-3 py-2 text-right">Tax</th>
                    <th className="px-3 py-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewData.lineItems.map((it, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2">
                        <p className="font-medium text-slate-900">{it.item}</p>
                        {it.description && <p className="text-slate-500">{it.description}</p>}
                      </td>
                      <td className="px-3 py-2 text-center">{it.quantity}</td>
                      <td className="px-3 py-2 text-right">{formatAED(it.unitPrice)}</td>
                      <td className="px-3 py-2 text-right">{formatAED(it.taxAmount)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{formatAED(it.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto w-64 space-y-1 text-xs pt-2 border-t border-slate-200">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatAED(previewData.subtotal)}</span>
                </div>
                {Number(previewData.discount || 0) > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Discount:</span>
                    <span>- {formatAED(previewData.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Tax ({previewData.taxRate}%):</span>
                  <span>{formatAED(previewData.taxAmount)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-1 border-t border-slate-200">
                  <span>Final Total:</span>
                  <span>{formatAED(previewData.totalAmount)}</span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700"
              >
                Edit
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="btn-primary text-sm"
              >
                {submitting ? 'Creating...' : 'Confirm & Save Invoice'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

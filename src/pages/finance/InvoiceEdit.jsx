import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  FileText,
  History,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import invoiceEditService from '../../services/invoiceEditService';
import taxManagementService from '../../services/taxManagementService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

function toCents(n) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 100) : 0;
}

function fromCents(c) {
  return Math.round(c) / 100;
}

const STATUS_STYLE = {
  Paid: 'bg-emerald-100 text-emerald-700',
  'Partially Paid': 'bg-amber-100 text-amber-800',
  Sent: 'bg-sky-100 text-sky-700',
  Draft: 'bg-slate-100 text-slate-700',
  Overdue: 'bg-rose-100 text-rose-700',
  Refunded: 'bg-purple-100 text-purple-700',
  'Partially Refunded': 'bg-purple-100 text-purple-700',
  Cancelled: 'bg-slate-200 text-slate-700',
};

export default function InvoiceEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const roleSlug = user?.role?.slug || '';
  const isElevatedAdmin = roleSlug === 'admin' || roleSlug === 'super-admin';

  // Invoice Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // Selected Invoice State
  const [loadingInvoice, setLoadingInvoice] = useState(Boolean(id));
  const [invoice, setInvoice] = useState(null);
  const [eligibility, setEligibility] = useState(null);
  const [editHistory, setEditHistory] = useState([]);

  // Editable Form Fields
  const [issuedDate, setIssuedDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('Net 15 Days');
  const [notes, setNotes] = useState('');
  const [taxRate, setTaxRate] = useState(0);
  const [taxConfigs, setTaxConfigs] = useState([]);
  const [selectedTaxConfigId, setSelectedTaxConfigId] = useState('');
  const [discount, setDiscount] = useState('0');
  const [lineItems, setLineItems] = useState([]);
  const [modificationReason, setModificationReason] = useState('');
  const [confirmImplications, setConfirmImplications] = useState(false);

  // Preview & Save
  const [comparison, setComparison] = useState(null);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);

  const runSearch = useCallback(async (q) => {
    setSearching(true);
    try {
      const res = await invoiceEditService.searchInvoices({
        search: q.trim() || undefined,
        limit: 25,
      });
      setSearchResults(res.data?.data?.invoices || []);
    } catch {
      // ignore transient error
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    taxManagementService
      .getConfigs({ status: 'Active' })
      .then((res) => setTaxConfigs(res.data?.data?.configurations || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm, runSearch]);

  const loadInvoiceDetail = useCallback(
    async (targetId) => {
      if (!targetId) {
        setInvoice(null);
        setEligibility(null);
        setEditHistory([]);
        return;
      }
      setLoadingInvoice(true);
      try {
        const res = await invoiceEditService.getInvoiceForEdit(targetId);
        const payload = res.data?.data || {};
        const inv = payload.invoice;
        setInvoice(inv);
        setEligibility(payload.eligibility || null);
        setEditHistory(payload.editHistory || []);

        if (inv) {
          setIssuedDate(inv.issuedDate ? new Date(inv.issuedDate).toISOString().slice(0, 10) : '');
          setDueDate(inv.dueDate ? new Date(inv.dueDate).toISOString().slice(0, 10) : '');
          setPaymentTerms(inv.paymentTerms || 'Net 15 Days');
          setNotes(inv.notes || '');
          setTaxRate(Number(inv.taxRate ?? 0));
          setDiscount(String(inv.discount ?? 0));
          setLineItems(
            (inv.lineItems || []).map((it, idx) => ({
              id: it._id || Date.now() + idx,
              item: it.item || '',
              description: it.description || '',
              quantity: Number(it.quantity || 1),
              unitPrice: String(it.unitPrice ?? 0),
              program: it.program || null,
            }))
          );
          setModificationReason('');
          setConfirmImplications(false);
          setComparison(null);
        }
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load invoice');
        navigate('/finance/invoices/edit');
      } finally {
        setLoadingInvoice(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    loadInvoiceDetail(id);
  }, [id, loadInvoiceDetail]);

  const handleAddItem = () => {
    setLineItems((prev) => [
      ...prev,
      { id: Date.now() + Math.random(), item: '', description: '', quantity: 1, unitPrice: '', program: null },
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

  // Live recalculated values
  const liveCalc = useMemo(() => {
    let subCents = 0;
    const rows = lineItems.map((it) => {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const unitCents = toCents(it.unitPrice);
      const baseCents = Math.round(qty * unitCents);
      subCents += baseCents;
      const tCents = Math.round((baseCents * Number(taxRate || 0)) / 100);
      return {
        ...it,
        lineTotal: fromCents(baseCents + tCents),
      };
    });
    const discCents = Math.min(subCents, Math.max(0, toCents(discount)));
    const netExclCents = Math.max(0, subCents - discCents);
    const taxCents = Math.round((netExclCents * Number(taxRate || 0)) / 100);
    const totalCents = netExclCents + taxCents;
    const paidCents = toCents(invoice?.amountPaid || 0);
    const balanceCents = Math.max(0, totalCents - paidCents);

    return {
      rows,
      subtotal: fromCents(subCents),
      discount: fromCents(discCents),
      taxAmount: fromCents(taxCents),
      totalAmount: fromCents(totalCents),
      balanceDue: fromCents(balanceCents),
    };
  }, [lineItems, taxRate, discount, invoice?.amountPaid]);

  const buildEditPayload = () => ({
    issuedDate,
    dueDate,
    paymentTerms,
    notes: notes.trim(),
    ...(selectedTaxConfigId ? { taxConfigId: selectedTaxConfigId } : {}),
    taxRate: Number(taxRate),
    discount: Number(discount) || 0,
    lineItems: lineItems.map((it) => ({
      item: it.item.trim(),
      description: it.description.trim(),
      quantity: Number(it.quantity) || 1,
      unitPrice: Number(it.unitPrice) || 0,
      ...(it.program ? { program: it.program } : {}),
    })),
    modificationReason: modificationReason.trim(),
    confirmFinancialImplications: confirmImplications,
  });

  const handlePreviewChanges = async () => {
    if (!invoice) return;
    setPreviewing(true);
    try {
      const res = await invoiceEditService.previewEdit(invoice._id, buildEditPayload());
      setComparison(res.data?.data || null);
      setShowCompareModal(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not preview changes');
    } finally {
      setPreviewing(false);
    }
  };

  const handleSaveChanges = async (e) => {
    if (e) e.preventDefault();
    if (!invoice || saving) return;

    if (!modificationReason.trim()) {
      toast.error('Please enter a Modification Reason for audit history.');
      return;
    }
    if (eligibility?.requiresSensitiveAuthorization && !confirmImplications) {
      toast.error('Please confirm you reviewed the payment/financial implications.');
      return;
    }

    setSaving(true);
    try {
      await invoiceEditService.updateInvoice(invoice._id, buildEditPayload());
      toast.success(`Invoice ${invoice.invoiceNumber} updated successfully.`);
      setShowCompareModal(false);
      await loadInvoiceDetail(invoice._id);
      runSearch(searchTerm);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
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
              <Pencil className="w-6 h-6 text-primary-600" />
              Invoice Editing &amp; Audit Workbench
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Search eligible invoices by Invoice Number, Student Name, or Student ID, preview financial differences, and maintain immutable edit history.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Panel: Invoice Search */}
          <div className="lg:col-span-4 space-y-4">
            <div className="card p-4 space-y-3">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Search Invoices
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Invoice #, Student Name, or ID..."
                  className="input-field pl-9 text-sm"
                />
              </div>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
                {searching ? (
                  <p className="p-4 text-xs text-slate-500">Searching invoices...</p>
                ) : searchResults.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">No matching invoices found.</p>
                ) : (
                  searchResults.map((inv) => {
                    const isSelected = String(inv._id) === String(id);
                    const locked = !inv.editEligibility?.canEdit;
                    return (
                      <button
                        key={inv._id}
                        type="button"
                        onClick={() => navigate(`/finance/invoices/${inv._id}/edit`)}
                        className={`w-full text-left p-3 space-y-1 transition-colors ${
                          isSelected ? 'bg-primary-50 border-l-4 border-l-primary-600' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {inv.invoiceNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              STATUS_STYLE[inv.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-800 truncate">
                          {inv.student?.fullName || inv.customer?.fullName || 'Student'}
                          {inv.student?.studentCode ? ` (${inv.student.studentCode})` : ''}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>Total: {formatAED(inv.totalAmount)}</span>
                          <span>
                            {locked ? 'Locked' : inv.editEligibility?.requiresSensitiveAuthorization ? 'Partial Paid' : 'Editable'}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right Panel: Invoice Editor + Comparison + Audit History */}
          <div className="lg:col-span-8 space-y-6">
            {loadingInvoice ? (
              <div className="card py-16">
                <Loader />
              </div>
            ) : !invoice ? (
              <div className="card p-12 text-center">
                <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h2 className="text-base font-semibold text-slate-800">
                  Select an Invoice to Edit
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Use the search list on the left to locate an invoice by Invoice Number, Student Name, or Student ID.
                </p>
              </div>
            ) : (
              <>
                {/* Eligibility & Financial Implications Banner */}
                {!eligibility?.canEdit ? (
                  <div className="card p-4 bg-rose-50 border-rose-200 flex items-start gap-3">
                    <Lock className="w-5 h-5 text-rose-600 mt-0.5 shrink-0" />
                    <div className="space-y-1 text-xs text-rose-900">
                      <p className="font-semibold text-sm">
                        Invoice {invoice.invoiceNumber} Is Locked From Editing
                      </p>
                      <p>{eligibility?.lockReason}</p>
                      {eligibility?.warnings?.map((w, idx) => (
                        <p key={idx}>{w}</p>
                      ))}
                    </div>
                  </div>
                ) : eligibility?.requiresSensitiveAuthorization ? (
                  <div className="card p-4 bg-amber-50 border-amber-300 space-y-2.5">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" />
                      <div className="text-xs text-amber-900 space-y-1">
                        <p className="font-semibold text-sm">
                          Financial Implications Notice — Recorded Payments Exist
                        </p>
                        {eligibility.warnings.map((w, idx) => (
                          <p key={idx}>{w}</p>
                        ))}
                        {!isElevatedAdmin && (
                          <p className="font-semibold text-rose-700">
                            Only Admin or Super Admin roles are authorized to save edits on partially paid invoices.
                          </p>
                        )}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-medium text-amber-900 pl-8 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmImplications}
                        onChange={(e) => setConfirmImplications(e.target.checked)}
                        className="rounded border-amber-400"
                      />
                      I acknowledge the existing {formatAED(eligibility.effectiveAmountPaid)} payment(s) and authorize recalculating the remaining balance.
                    </label>
                  </div>
                ) : (
                  <div className="card p-3.5 bg-emerald-50 border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Invoice <strong>{invoice.invoiceNumber}</strong> ({invoice.status}) has zero recorded payments/refunds and is eligible for full editing.
                    </span>
                  </div>
                )}

                {/* Edit Form */}
                <form onSubmit={handleSaveChanges} className="card p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Editing {invoice.invoiceNumber}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Student: {invoice.student?.fullName || invoice.customer?.fullName}{' '}
                        {invoice.student?.studentCode ? `(${invoice.student.studentCode})` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        STATUS_STYLE[invoice.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {invoice.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Invoice Date
                      </label>
                      <input
                        type="date"
                        disabled={!eligibility?.canEdit}
                        value={issuedDate}
                        onChange={(e) => setIssuedDate(e.target.value)}
                        className="input-field text-sm disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Due Date
                      </label>
                      <input
                        type="date"
                        disabled={!eligibility?.canEdit}
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="input-field text-sm disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Tax Configuration / Rate
                      </label>
                      {taxConfigs.length > 0 ? (
                        <select
                          disabled={!eligibility?.canEdit}
                          value={selectedTaxConfigId}
                          onChange={(e) => {
                            const cid = e.target.value;
                            setSelectedTaxConfigId(cid);
                            const found = taxConfigs.find((c) => c._id === cid);
                            if (found) setTaxRate(Number(found.taxRate));
                            else setTaxRate(0);
                          }}
                          className="input-field text-sm disabled:bg-slate-100"
                        >
                          <option value="">No Tax / Remove Tax (0%)</option>
                          {Number(taxRate) > 0 && !taxConfigs.some((c) => Number(c.taxRate) === Number(taxRate)) && (
                            <option value="__existing__">Keep Existing Rate ({taxRate}%)</option>
                          )}
                          {taxConfigs.map((tc) => (
                            <option key={tc._id} value={tc._id}>
                              {tc.taxName} ({tc.taxCode} — {tc.taxRate}%)
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select
                          disabled={!eligibility?.canEdit}
                          value={taxRate}
                          onChange={(e) => setTaxRate(Number(e.target.value))}
                          className="input-field text-sm disabled:bg-slate-100"
                        >
                          <option value={0}>0% Tax Exempt / Removed</option>
                          {Number(invoice?.taxRate || 0) > 0 && (
                            <option value={Number(invoice.taxRate)}>{invoice.taxRate}% (Existing)</option>
                          )}
                        </select>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Discount (AED)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={!eligibility?.canEdit}
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        className="input-field text-sm disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  {/* Editable Line Items */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase text-slate-600">
                        Invoice Items
                      </label>
                      {eligibility?.canEdit && (
                        <button
                          type="button"
                          onClick={handleAddItem}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Item
                        </button>
                      )}
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50 text-xs text-slate-600 uppercase">
                          <tr>
                            <th className="px-3 py-2 text-left">Item</th>
                            <th className="px-3 py-2 text-left">Description</th>
                            <th className="px-3 py-2 text-center w-20">Qty</th>
                            <th className="px-3 py-2 text-right w-28">Unit Price</th>
                            <th className="px-3 py-2 text-right w-28">Total</th>
                            {eligibility?.canEdit && <th className="px-2 py-2 w-10"></th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {liveCalc.rows.map((row) => (
                            <tr key={row.id}>
                              <td className="p-2">
                                <input
                                  type="text"
                                  disabled={!eligibility?.canEdit}
                                  value={row.item}
                                  onChange={(e) => handleItemChange(row.id, 'item', e.target.value)}
                                  className="input-field text-xs disabled:bg-slate-100"
                                />
                              </td>
                              <td className="p-2">
                                <input
                                  type="text"
                                  disabled={!eligibility?.canEdit}
                                  value={row.description}
                                  onChange={(e) =>
                                    handleItemChange(row.id, 'description', e.target.value)
                                  }
                                  className="input-field text-xs disabled:bg-slate-100"
                                />
                              </td>
                              <td className="p-2">
                                <input
                                  type="number"
                                  min="1"
                                  disabled={!eligibility?.canEdit}
                                  value={row.quantity}
                                  onChange={(e) =>
                                    handleItemChange(row.id, 'quantity', e.target.value)
                                  }
                                  className="input-field text-xs text-center disabled:bg-slate-100"
                                />
                              </td>
                              <td className="p-2">
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  disabled={!eligibility?.canEdit}
                                  value={row.unitPrice}
                                  onChange={(e) =>
                                    handleItemChange(row.id, 'unitPrice', e.target.value)
                                  }
                                  className="input-field text-xs text-right disabled:bg-slate-100"
                                />
                              </td>
                              <td className="px-3 py-2 text-right font-semibold text-xs whitespace-nowrap">
                                {formatAED(row.lineTotal)}
                              </td>
                              {eligibility?.canEdit && (
                                <td className="p-2 text-center">
                                  <button
                                    type="button"
                                    disabled={lineItems.length <= 1}
                                    onClick={() => handleRemoveItem(row.id)}
                                    className="text-slate-400 hover:text-rose-600 disabled:opacity-30"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Notes & Previous vs Updated Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Invoice Description / Notes
                        </label>
                        <textarea
                          rows={2}
                          disabled={!eligibility?.canEdit}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="input-field text-sm disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Modification Reason <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          disabled={!eligibility?.canEdit}
                          value={modificationReason}
                          onChange={(e) => setModificationReason(e.target.value)}
                          placeholder="Required: Explain why this invoice is being edited..."
                          className="input-field text-sm disabled:bg-slate-100"
                        />
                      </div>
                    </div>

                    {/* Side-by-Side Previous vs Recalculated */}
                    <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-2 text-xs">
                      <p className="font-semibold text-slate-800 uppercase tracking-wider">
                        Previous vs. Updated Totals
                      </p>
                      <div className="grid grid-cols-3 gap-2 font-semibold text-slate-500 border-b border-slate-200 pb-1">
                        <span>Metric</span>
                        <span className="text-right">Previous</span>
                        <span className="text-right text-primary-700">Updated</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <span>Subtotal</span>
                        <span className="text-right">{formatAED(invoice.subtotal)}</span>
                        <span className="text-right font-semibold">{formatAED(liveCalc.subtotal)}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <span>Tax ({taxRate}%)</span>
                        <span className="text-right">{formatAED(invoice.taxAmount)}</span>
                        <span className="text-right font-semibold">{formatAED(liveCalc.taxAmount)}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 font-bold text-sm border-t border-slate-200 pt-1.5">
                        <span>Total</span>
                        <span className="text-right">{formatAED(invoice.totalAmount)}</span>
                        <span className="text-right text-primary-700">
                          {formatAED(liveCalc.totalAmount)}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-amber-800">
                        <span>Balance Due</span>
                        <span className="text-right">{formatAED(invoice.balanceDue)}</span>
                        <span className="text-right font-semibold">
                          {formatAED(liveCalc.balanceDue)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {eligibility?.canEdit && (
                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={handlePreviewChanges}
                        disabled={previewing || saving}
                        className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-4 h-4" />
                        {previewing ? 'Comparing...' : 'Compare Previous vs Updated'}
                      </button>
                      <button
                        type="submit"
                        disabled={saving || (eligibility.requiresSensitiveAuthorization && !isElevatedAdmin)}
                        className="btn-primary text-sm inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {saving ? 'Saving Changes...' : 'Save Approved Changes'}
                      </button>
                    </div>
                  )}
                </form>

                {/* Immutable Audit History Section */}
                <div className="card p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <History className="w-4 h-4 text-primary-600" />
                    Invoice Editing Audit History ({editHistory.length})
                  </h3>

                  {editHistory.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">
                      No edits have been recorded for this invoice yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {editHistory.map((log) => (
                        <div
                          key={log._id}
                          className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              Modified by {log.modifiedBy?.fullName || log.modifiedBy?.email || 'Admin'}
                            </span>
                            <span className="text-slate-500">
                              {new Date(log.modificationDate || log.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-slate-700">
                            <strong>Reason:</strong> {log.modificationReason}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-slate-600">
                            <span>
                              Previous Total: <strong>{formatAED(log.previousValues?.totalAmount)}</strong>
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              Updated Total: <strong className="text-primary-700">{formatAED(log.updatedValues?.totalAmount)}</strong>
                            </span>
                            {Array.isArray(log.changedFields) && log.changedFields.length > 0 && (
                              <span className="text-slate-500">
                                ({log.changedFields.join(', ')})
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Authoritative Preview Comparison Modal */}
      {showCompareModal && comparison && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Confirm Invoice Changes — {comparison.previousValues.invoiceNumber}
              </h2>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <p className="font-semibold text-slate-700 uppercase">Previous Values</p>
                <p>Subtotal: {formatAED(comparison.previousValues.subtotal)}</p>
                <p>Tax ({comparison.previousValues.taxRate}%): {formatAED(comparison.previousValues.taxAmount)}</p>
                <p className="font-bold">Total: {formatAED(comparison.previousValues.totalAmount)}</p>
                <p>Balance Due: {formatAED(comparison.previousValues.balanceDue)}</p>
                <p>Due Date: {new Date(comparison.previousValues.dueDate).toLocaleDateString()}</p>
              </div>
              <div className="p-3.5 rounded-lg bg-primary-50/50 border border-primary-200 space-y-1.5">
                <p className="font-semibold text-primary-800 uppercase">Updated Values</p>
                <p>Subtotal: {formatAED(comparison.updatedValues.subtotal)}</p>
                <p>Tax ({comparison.updatedValues.taxRate}%): {formatAED(comparison.updatedValues.taxAmount)}</p>
                <p className="font-bold text-primary-800">Total: {formatAED(comparison.updatedValues.totalAmount)}</p>
                <p>Balance Due: {formatAED(comparison.updatedValues.balanceDue)}</p>
                <p>Due Date: {new Date(comparison.updatedValues.dueDate).toLocaleDateString()}</p>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveChanges()}
                className="btn-primary text-sm"
              >
                {saving ? 'Saving...' : 'Confirm & Save Edit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

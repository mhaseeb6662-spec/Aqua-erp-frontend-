import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Paperclip,
  Plus,
  Receipt,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import expenseService from '../../services/expenseService';
import portalService from '../../services/portalService';
import { useAuth } from '../../context/AuthContext';

export default function ExpenseForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);

  // Inline category add
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  // Form fields
  const [title, setTitle] = useState('');
  const [expenseReference, setExpenseReference] = useState('');
  const [category, setCategory] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState('Recorded');
  const [branchId, setBranchId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [description, setDescription] = useState('');
  const [supportingDocument, setSupportingDocument] = useState(null);
  const [documentUrl, setDocumentUrl] = useState('');
  const [recordedByDisplay, setRecordedByDisplay] = useState('');

  const currentUserLabel = useMemo(() => {
    if (!user) return 'Authorized Staff';
    const full = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.fullName || '';
    return full ? `${full} (${user.email})` : user.email;
  }, [user]);

  useEffect(() => {
    expenseService
      .getCategories()
      .then((res) => {
        const list = res.data?.data?.categories || [];
        setCategories(list);
        if (!isEdit && list.length > 0) {
          setCategory((prev) => prev || list[0].label);
        }
      })
      .catch(() => {});

    portalService
      .getBranches()
      .then((res) => setBranches(res.data?.data || []))
      .catch(() => {});
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit) {
      setRecordedByDisplay(currentUserLabel);
      return;
    }

    setLoading(true);
    expenseService
      .getExpense(id)
      .then((res) => {
        const exp = res.data?.data?.expense;
        if (!exp) return;
        setTitle(exp.title || '');
        setExpenseReference(exp.expenseReference || '');
        setCategory(exp.category || '');
        setExpenseDate(exp.expenseDate ? new Date(exp.expenseDate).toISOString().slice(0, 10) : '');
        setAmount(String(exp.amount ?? ''));
        setStatus(exp.status === 'Paid' ? 'Paid' : 'Recorded');
        setBranchId(exp.branch?._id || '');
        setPaymentMethod(exp.paymentMethod || '');
        setDescription(exp.description || '');
        if (exp.supportingDocument?.fileName || exp.supportingDocument?.dataUrl) {
          setSupportingDocument(exp.supportingDocument);
        }
        setDocumentUrl(exp.supportingDocument?.fileUrl || '');
        const recBy = exp.recordedBy;
        setRecordedByDisplay(
          recBy
            ? `${recBy.fullName || `${recBy.firstName || ''} ${recBy.lastName || ''}`.trim()} (${recBy.email})`
            : currentUserLabel
        );
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Failed to load expense record.');
        navigate('/expenses');
      })
      .finally(() => setLoading(false));
  }, [id, isEdit, currentUserLabel, navigate]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Supporting document cannot exceed 5 MB.');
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
        fileUrl: documentUrl.trim(),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAddCategory = async () => {
    if (!newCategoryInput.trim() || addingCat) return;
    setAddingCat(true);
    try {
      const res = await expenseService.createCategory({ label: newCategoryInput.trim() });
      const created = res.data?.data?.category;
      setCategories((prev) => [...prev, created]);
      setCategory(created.label);
      setNewCategoryInput('');
      toast.success(`Category "${created.label}" added.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add category.');
    } finally {
      setAddingCat(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Expense title is required.');
      return;
    }
    if (!category.trim()) {
      toast.error('Expense category is required.');
      return;
    }
    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      toast.error('Expense amount must be greater than zero.');
      return;
    }

    setSaving(true);
    try {
      const docPayload =
        supportingDocument || documentUrl.trim()
          ? {
              fileName: supportingDocument?.fileName || 'Supporting Document Link',
              mimeType: supportingDocument?.mimeType || '',
              fileSize: supportingDocument?.fileSize || 0,
              dataUrl: supportingDocument?.dataUrl || '',
              fileUrl: documentUrl.trim(),
            }
          : isEdit
            ? null
            : undefined;

      const matchedCategory = categories.find(
        (c) => c.label.toLowerCase() === category.trim().toLowerCase()
      );

      const payload = {
        title: title.trim(),
        expenseReference: expenseReference.trim() || undefined,
        category: matchedCategory ? matchedCategory.label : category.trim(),
        ...(matchedCategory?._id ? { categoryRef: matchedCategory._id } : {}),
        expenseDate,
        amount: numAmt,
        status,
        branchId: branchId || undefined,
        paymentMethod,
        description: description.trim(),
        ...(docPayload !== undefined ? { supportingDocument: docPayload } : {}),
      };

      if (isEdit) {
        await expenseService.updateExpense(id, payload);
        toast.success('Expense updated successfully.');
        navigate(`/expenses/${id}`);
      } else {
        const res = await expenseService.createExpense(payload);
        const created = res.data?.data?.expense;
        toast.success(`Expense ${created?.expenseId || ''} recorded.`);
        navigate(`/expenses/${created?._id || ''}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-12">
          <Loader label="Loading expense record..." />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <Link
            to={isEdit ? `/expenses/${id}` : '/expenses'}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-ocean-600 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isEdit ? 'Back to Expense Details' : 'Back to Expenses'}
          </Link>
          <div className="flex items-center gap-2">
            <Receipt className="w-6 h-6 text-ocean-600" />
            <h1 className="text-2xl font-bold text-slate-900">
              {isEdit ? 'Edit Business Expense' : 'Add Business Expense'}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Record or update operational expenses independently without altering Finance invoices, payments, or revenue reports.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label-field">
                Expense Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Boat Marine Fuel Refill"
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="label-field">Expense Reference (Optional, Unique)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={expenseReference}
                  onChange={(e) => setExpenseReference(e.target.value.toUpperCase())}
                  placeholder="e.g. INV-SUP-2026-01"
                  className="input-field font-mono uppercase"
                />
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
                    setExpenseReference(`EXR-${d}-${Math.floor(100 + Math.random() * 900)}`);
                  }}
                  className="btn-secondary px-2.5 text-xs shrink-0 inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Auto
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label-field">
                Expense Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input-field"
                required
              >
                <option value="">-- Select category --</option>
                {categories.map((c) => (
                  <option key={c._id} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
              <div className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={newCategoryInput}
                  onChange={(e) => setNewCategoryInput(e.target.value)}
                  placeholder="New category..."
                  className="input-field text-xs py-1"
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={addingCat || !newCategoryInput.trim()}
                  className="btn-secondary px-2 py-1 text-xs shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="label-field">
                Expense Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="label-field">
                Expense Amount (AED) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 450.00"
                className="input-field font-semibold"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label-field">Branch (Optional)</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="input-field"
              >
                <option value="">-- No branch specified --</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-field">Payment Method (Optional)</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="input-field"
              >
                <option value="">-- Not specified --</option>
                <option value="Cash">Cash</option>
                <option value="Credit Card">Credit Card</option>
                <option value="Debit Card">Debit Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Company Card">Company Card</option>
                <option value="Cheque">Cheque</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="label-field">Expense Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="input-field"
              >
                <option value="Recorded">Recorded</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-field">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Details of the expense, vendor, or operational context..."
              className="input-field"
              maxLength={2000}
            />
          </div>

          {/* Supporting Document Upload */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <Paperclip className="w-3.5 h-3.5" />
              <span>Supporting Document Upload (Optional)</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="label-field text-xs">Upload Receipt / Voucher (PDF or Image, max 5 MB)</label>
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
                <label className="label-field text-xs">Or Document URL / Reference</label>
                <input
                  type="text"
                  value={documentUrl}
                  onChange={(e) => setDocumentUrl(e.target.value)}
                  placeholder="https://..."
                  className="input-field text-xs"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="label-field">Recorded By</label>
            <input
              type="text"
              value={recordedByDisplay}
              readOnly
              className="input-field bg-slate-50 text-slate-600 cursor-not-allowed"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Link to={isEdit ? `/expenses/${id}` : '/expenses'} className="btn-secondary">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Saving...' : isEdit ? 'Save Expense Changes' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

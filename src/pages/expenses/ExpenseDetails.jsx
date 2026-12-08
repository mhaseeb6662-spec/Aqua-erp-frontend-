import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  Building,
  Calendar,
  FileText,
  History,
  Paperclip,
  Pencil,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import ConfirmModal from '../../components/common/ConfirmModal';
import expenseService from '../../services/expenseService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

const STATUS_BADGE = {
  Recorded: 'bg-sky-50 text-sky-700 border border-sky-200',
  Paid: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Void: 'bg-rose-50 text-rose-700 border border-rose-200',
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

function formatUser(u) {
  if (!u || typeof u !== 'object') return 'System';
  return u.fullName || `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email || 'System';
}

export default function ExpenseDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();

  const canUpdate = hasPermission('expenses:update');
  const canDelete = hasPermission('expenses:delete');

  const [expense, setExpense] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadExpense = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await expenseService.getExpense(id);
      const data = res.data?.data || {};
      setExpense(data.expense || null);
      setAuditLogs(data.auditLogs || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load expense details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadExpense();
  }, [loadExpense]);

  const handleVoidSubmit = async (e) => {
    e.preventDefault();
    if (!voidReason.trim() || voiding) return;
    setVoiding(true);
    try {
      await expenseService.voidExpense(expense._id, { reason: voidReason.trim() });
      toast.success('Expense voided.');
      setVoidOpen(false);
      setVoidReason('');
      loadExpense();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not void expense.');
    } finally {
      setVoiding(false);
    }
  };

  const handleConfirmDelete = async () => {
    try {
      await expenseService.deleteExpense(expense._id, 'Authorized permanent delete');
      toast.success('Expense deleted and audit snapshot preserved.');
      navigate('/expenses');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete expense.');
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-12">
          <Loader label="Loading expense details..." />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !expense) {
    return (
      <DashboardLayout>
        <div className="card p-10 text-center max-w-lg mx-auto mt-8">
          <Receipt className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">Expense Not Found</h2>
          <p className="text-sm text-slate-500 mt-1">{error || 'Unable to locate this expense.'}</p>
          <Link to="/expenses" className="btn-secondary mt-5 inline-flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back to Expenses
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/expenses"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-ocean-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Expenses
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold font-mono text-slate-900">{expense.expenseId}</h1>
              <span className={`badge ${STATUS_BADGE[expense.status] || ''}`}>{expense.status}</span>
            </div>
            <p className="text-sm font-medium text-slate-700 mt-0.5">{expense.title}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {canUpdate && expense.status !== 'Void' && (
              <Link
                to={`/expenses/${expense._id}/edit`}
                className="btn-secondary inline-flex items-center gap-1.5 text-xs"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Expense
              </Link>
            )}
            {(canUpdate || canDelete) && expense.status !== 'Void' && (
              <button
                type="button"
                onClick={() => setVoidOpen(true)}
                className="btn-danger inline-flex items-center gap-1.5 text-xs"
              >
                <Ban className="w-3.5 h-3.5" />
                Void Expense
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="btn-secondary text-rose-700 border-rose-200 hover:bg-rose-50 inline-flex items-center gap-1.5 text-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>

        {/* Void Alert */}
        {expense.status === 'Void' && (
          <div className="card p-4 bg-rose-50 border border-rose-200 text-xs text-rose-900">
            <span className="font-bold">Voided</span> on {formatDateTime(expense.voidedAt)} by{' '}
            {formatUser(expense.voidedBy)} — Reason: {expense.voidReason || '—'}
          </div>
        )}

        {/* Key Figures */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-5 border-l-4 border-l-ocean-600">
            <div className="text-xs uppercase font-semibold text-slate-500">Expense Amount</div>
            <div className="text-2xl font-bold text-slate-900 mt-2">
              {formatAED(expense.amount)}
            </div>
          </div>
          <div className="card p-5">
            <div className="text-xs uppercase font-semibold text-slate-500">Category</div>
            <div className="text-base font-bold text-slate-900 mt-2">{expense.category}</div>
          </div>
          <div className="card p-5">
            <div className="text-xs uppercase font-semibold text-slate-500">Expense Date</div>
            <div className="text-base font-bold text-slate-900 mt-2 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-400" />
              {new Date(expense.expenseDate).toLocaleDateString('en-AE', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            </div>
          </div>
        </div>

        {/* Detailed Metadata */}
        <div className="card p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-ocean-600" />
            Expense Record Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Expense ID</div>
              <div className="font-mono font-bold text-slate-900 mt-1">{expense.expenseId}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Expense Reference</div>
              <div className="font-mono font-semibold text-slate-900 mt-1">
                {expense.expenseReference || '—'}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Payment Method</div>
              <div className="font-medium text-slate-900 mt-1">
                {expense.paymentMethod || 'Not specified'}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Branch</div>
              <div className="font-medium text-slate-900 mt-1 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-slate-400" />
                {expense.branch ? `${expense.branch.name} (${expense.branch.code})` : '—'}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Recorded By</div>
              <div className="font-medium text-slate-900 mt-1">{formatUser(expense.recordedBy)}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {formatDateTime(expense.createdAt)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 uppercase font-semibold">Supporting Document</div>
              {expense.supportingDocument &&
              (expense.supportingDocument.dataUrl || expense.supportingDocument.fileUrl) ? (
                <a
                  href={expense.supportingDocument.dataUrl || expense.supportingDocument.fileUrl}
                  download={expense.supportingDocument.fileName || 'expense-document'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-ocean-600 hover:underline mt-1"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  {expense.supportingDocument.fileName || 'Download Supporting Document'}
                </a>
              ) : (
                <div className="text-xs text-slate-500 mt-1">No document uploaded</div>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm">
            <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Description</div>
            <p className="text-slate-700">{expense.description || 'No description provided.'}</p>
          </div>
        </div>

        {/* Audit History */}
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
            <History className="w-4 h-4 text-ocean-600" />
            <h2 className="text-base font-bold text-slate-900">
              Expense Audit History ({auditLogs.length})
            </h2>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No audit history entries found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Performed By</th>
                    <th className="px-4 py-3">Reason / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log._id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-600">
                        {formatDateTime(log.performedAt || log.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-800">
                        {log.action}
                      </td>
                      <td className="px-4 py-2.5">{formatUser(log.performedBy)}</td>
                      <td className="px-4 py-2.5 text-slate-600">{log.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Void Modal */}
      {voidOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Void Expense</h2>
              <button
                type="button"
                onClick={() => setVoidOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleVoidSubmit} className="p-6 space-y-4">
              <div>
                <label className="label-field">Reason for Voiding</label>
                <input
                  type="text"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  className="input-field"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setVoidOpen(false)}
                  className="btn-secondary"
                  disabled={voiding}
                >
                  Cancel
                </button>
                <button type="submit" disabled={voiding} className="btn-danger">
                  {voiding ? 'Voiding...' : 'Confirm Void'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={deleteOpen}
        title={`Delete Expense ${expense.expenseId}?`}
        message="This will permanently remove the expense record while preserving an audit deletion snapshot. Consider voiding instead if you want to retain the row in history."
        confirmLabel="Delete Expense"
        danger={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </DashboardLayout>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Edit2,
  FolderKanban,
  Plus,
  Power,
  Search,
  Tag,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import expenseService from '../../services/expenseService';
import { useAuth } from '../../context/AuthContext';

const formatDate = (dateValue) => {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatUser = (user) => {
  if (!user) return 'System';
  const fullName =
    user.fullName ||
    `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return fullName || user.email || 'Authorized Admin';
};

export default function ExpenseCategories() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('expenses:create');
  const canUpdate = hasPermission('expenses:update');

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Active');
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const params = { includeInactive: 'true' };
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'all') params.status = statusFilter;
      const res = await expenseService.getCategories(params);
      setCategories(res.data?.data?.categories || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load expense categories');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setLabel('');
    setDescription('');
    setStatus('Active');
    setModalOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCategory(cat);
    setLabel(cat.label || '');
    setDescription(cat.description || '');
    setStatus(cat.status || (cat.isActive === false ? 'Inactive' : 'Active'));
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalOpen(false);
    setEditingCategory(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) {
      toast.error('Category Name is required');
      return;
    }

    setSubmitting(true);
    try {
      if (editingCategory) {
        const targetId = editingCategory.categoryId || editingCategory._id;
        await expenseService.updateCategory(targetId, {
          label: trimmed,
          description: description.trim(),
          status,
        });
        toast.success(`Category "${trimmed}" updated`);
      } else {
        await expenseService.createCategory({
          label: trimmed,
          description: description.trim(),
          status,
        });
        toast.success(`Category "${trimmed}" created`);
      }
      setModalOpen(false);
      setEditingCategory(null);
      await loadCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save category');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (cat) => {
    if (!canUpdate) return;
    const currentStatus = cat.status || (cat.isActive === false ? 'Inactive' : 'Active');
    const nextStatus = currentStatus === 'Active' ? 'Inactive' : 'Active';
    const targetId = cat.categoryId || cat._id;

    setTogglingId(cat._id);
    try {
      await expenseService.updateCategory(targetId, { status: nextStatus });
      toast.success(`Category "${cat.label}" marked ${nextStatus}`);
      await loadCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update category status');
    } finally {
      setTogglingId(null);
    }
  };

  const totalCount = categories.length;
  const activeCount = categories.filter(
    (c) => (c.status || (c.isActive === false ? 'Inactive' : 'Active')) === 'Active'
  ).length;
  const inactiveCount = totalCount - activeCount;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/expenses"
              className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Expenses
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <Tag className="w-6 h-6 text-primary-600" />
              Expense Categories Management
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Create, organize, edit, and manage status for dedicated expense categories.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/expenses/history"
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors"
            >
              Expense History
            </Link>
            {canCreate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="btn-primary inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Category
              </button>
            )}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Total Categories
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{totalCount}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-medium text-emerald-700 uppercase tracking-wider">
              Active Categories
            </p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{activeCount}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Inactive Categories
            </p>
            <p className="text-2xl font-bold text-slate-700 mt-1">{inactiveCount}</p>
          </div>
        </div>

        {/* Search & Status Filter */}
        <div className="card p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Category ID, Name, or Description..."
                className="input-field pl-9"
              />
            </div>

            <div className="flex items-center gap-2">
              {['all', 'Active', 'Inactive'].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStatusFilter(opt)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                    statusFilter === opt
                      ? 'bg-primary-600 text-white border-primary-600'
                      : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt === 'all' ? 'All Statuses' : opt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Categories Table */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="py-12">
              <Loader />
            </div>
          ) : categories.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <FolderKanban className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-800">
                No Expense Categories Found
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                {search || statusFilter !== 'all'
                  ? 'No categories matched your current search or status filter.'
                  : 'Create your first expense category so administrators can associate expenses cleanly.'}
              </p>
              {canCreate && !search && statusFilter === 'all' && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="btn-primary inline-flex items-center gap-2 mt-4"
                >
                  <Plus className="w-4 h-4" />
                  Create First Category
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">Category ID</th>
                    <th className="px-4 py-3 text-left font-semibold">Category Name</th>
                    <th className="px-4 py-3 text-left font-semibold">Description</th>
                    <th className="px-4 py-3 text-center font-semibold">Expenses</th>
                    <th className="px-4 py-3 text-left font-semibold">Created Date</th>
                    <th className="px-4 py-3 text-left font-semibold">Created By</th>
                    <th className="px-4 py-3 text-left font-semibold">Category Status</th>
                    {canUpdate && (
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {categories.map((cat) => {
                    const effectiveStatus =
                      cat.status || (cat.isActive === false ? 'Inactive' : 'Active');
                    const isActive = effectiveStatus === 'Active';

                    return (
                      <tr key={cat._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                          {cat.categoryId || cat.code || cat._id}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {cat.label}
                        </td>
                        <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                          {cat.description || '—'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                            {cat.expenseCount ?? 0}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {formatDate(cat.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                          {formatUser(cat.createdBy)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {effectiveStatus}
                          </span>
                        </td>
                        {canUpdate && (
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(cat)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={togglingId === cat._id}
                                onClick={() => handleToggleStatus(cat)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                                  isActive
                                    ? 'border-amber-300 text-amber-700 hover:bg-amber-50'
                                    : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                <Power className="w-3.5 h-3.5" />
                                {isActive ? 'Deactivate' : 'Activate'}
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingCategory ? 'Edit Expense Category' : 'Add Expense Category'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {editingCategory?.categoryId && (
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Category ID
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={editingCategory.categoryId}
                    className="input-field bg-slate-50 text-slate-600 font-mono text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Category Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g., Boat Fuel & Marine Operations"
                  className="input-field"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description explaining what expenses belong in this category..."
                  className="input-field"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Category Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="input-field"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary inline-flex items-center gap-2"
                >
                  {submitting
                    ? 'Saving...'
                    : editingCategory
                    ? 'Save Changes'
                    : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

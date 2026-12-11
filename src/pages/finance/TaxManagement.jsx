import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Edit2,
  History,
  Percent,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import taxManagementService from '../../services/taxManagementService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

export default function TaxManagement() {
  const { hasPermission } = useAuth();
  const canManageTax = hasPermission('core:settings:manage');

  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCfg, setEditingCfg] = useState(null);
  const [taxName, setTaxName] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [taxType, setTaxType] = useState('Standard');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Active');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [allowExemption, setAllowExemption] = useState(true);
  const [modificationReason, setModificationReason] = useState('');
  const [saving, setSaving] = useState(false);

  // Audit History Modal
  const [historyTarget, setHistoryTarget] = useState(null);
  const [historyLogs, setHistoryLogs] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Tax Calculator Preview
  const [calcAmount, setCalcAmount] = useState('1000');
  const [calcTaxConfigId, setCalcTaxConfigId] = useState('');
  const [calcExempt, setCalcExempt] = useState(false);
  const [calcExemptionReason, setCalcExemptionReason] = useState('');
  const [calcResult, setCalcResult] = useState(null);

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'all') params.status = statusFilter;
      const res = await taxManagementService.getConfigs(params);
      const list = res.data?.data?.configurations || [];
      setConfigs(list);
      if (!calcTaxConfigId) {
        const firstActive = list.find((c) => c.status === 'Active');
        if (firstActive) setCalcTaxConfigId(firstActive._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load tax configurations');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, calcTaxConfigId]);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  const openCreateModal = () => {
    setEditingCfg(null);
    setTaxName('');
    setTaxCode('');
    setTaxRate('');
    setTaxType('Standard');
    setDescription('');
    setStatus('Active');
    setEffectiveDate('');
    setAllowExemption(true);
    setModificationReason('');
    setModalOpen(true);
  };

  const openEditModal = (cfg) => {
    setEditingCfg(cfg);
    setTaxName(cfg.taxName || '');
    setTaxCode(cfg.taxCode || '');
    setTaxRate(String(cfg.taxRate ?? ''));
    setTaxType(cfg.taxType || 'Standard');
    setDescription(cfg.description || '');
    setStatus(cfg.status || 'Active');
    setEffectiveDate(
      cfg.effectiveDate ? new Date(cfg.effectiveDate).toISOString().slice(0, 10) : ''
    );
    setAllowExemption(cfg.allowExemption !== false);
    setModificationReason('');
    setModalOpen(true);
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!taxName.trim() || !taxCode.trim() || !taxType.trim() || taxRate === '') {
      toast.error('Tax Name, Code, Rate, and Type are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        taxName: taxName.trim(),
        taxCode: taxCode.trim().toUpperCase(),
        taxRate: Number(taxRate),
        taxType: taxType.trim(),
        description: description.trim(),
        status,
        effectiveDate: effectiveDate || null,
        allowExemption,
        ...(editingCfg ? { modificationReason: modificationReason.trim() } : {}),
      };

      if (editingCfg) {
        await taxManagementService.updateConfig(editingCfg._id, payload);
        toast.success(`Tax configuration "${payload.taxCode}" updated.`);
      } else {
        await taxManagementService.createConfig(payload);
        toast.success(`Tax configuration "${payload.taxCode}" created.`);
      }
      setModalOpen(false);
      await loadConfigs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save tax configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (cfg) => {
    const nextStatus = cfg.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await taxManagementService.updateConfig(cfg._id, {
        status: nextStatus,
        modificationReason: `Status changed from ${cfg.status} to ${nextStatus}`,
      });
      toast.success(`${cfg.taxCode} marked ${nextStatus}.`);
      await loadConfigs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change tax status');
    }
  };

  const handleDeleteConfig = async (cfg) => {
    const confirmed = window.confirm(
      `Permanently remove tax configuration "${cfg.taxName} (${cfg.taxCode} — ${cfg.taxRate}%)"? Historical invoices remain preserved.`
    );
    if (!confirmed) return;
    try {
      await taxManagementService.deleteConfig(cfg._id, {
        reason: `Removed tax ${cfg.taxCode} via Tax Management`,
      });
      toast.success(`Tax configuration "${cfg.taxCode}" permanently removed.`);
      if (calcTaxConfigId === cfg._id) {
        setCalcTaxConfigId('');
        setCalcResult(null);
      }
      await loadConfigs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete tax configuration');
    }
  };

  const handleOpenHistory = async (cfg) => {
    setHistoryTarget(cfg);
    setLoadingHistory(true);
    try {
      const res = await taxManagementService.getConfigHistory(cfg._id);
      setHistoryLogs(res.data?.data?.history || []);
    } catch {
      toast.error('Could not load tax configuration audit history');
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleRunCalculation = async (e) => {
    e.preventDefault();
    if (!calcTaxConfigId) {
      toast.error('Select an Active Tax Configuration to test calculation.');
      return;
    }
    try {
      const res = await taxManagementService.calculateTax({
        taxConfigId: calcTaxConfigId,
        isTaxExempt: calcExempt,
        exemptionReason: calcExempt ? calcExemptionReason || 'Approved tax exemption' : '',
        lineItems: [
          {
            item: 'Sample Taxable Item',
            quantity: 1,
            unitPrice: Number(calcAmount) || 0,
          },
        ],
      });
      setCalcResult(res.data?.data?.calculation || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Calculation failed');
    }
  };

  const activeConfigs = configs.filter((c) => c.status === 'Active');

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
              <Percent className="w-6 h-6 text-primary-600" />
              Advanced Tax Management
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Centralized tax configuration, effective dates, approved exemptions, and immutable historical tax preservation.
            </p>
          </div>

          {canManageTax && (
            <button
              type="button"
              onClick={openCreateModal}
              className="btn-primary inline-flex items-center gap-2 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              Add Tax Configuration
            </button>
          )}
        </div>

        {/* Search & Filters */}
        <div className="card p-4 flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Tax Code, Name, Type, or Description..."
              className="input-field pl-9 text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            {['all', 'Active', 'Inactive'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setStatusFilter(opt)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${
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

        {/* Tax Configurations Table */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="py-12">
              <Loader />
            </div>
          ) : configs.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h2 className="text-base font-semibold text-slate-800">
                No Tax Configurations Defined
              </h2>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Authorized administrators can create tax configurations here according to approved business requirements without hardcoded tax rules.
              </p>
              {canManageTax && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="btn-primary inline-flex items-center gap-2 mt-4"
                >
                  <Plus className="w-4 h-4" />
                  Create Tax Configuration
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">Tax Code</th>
                    <th className="px-4 py-3 text-left font-semibold">Tax Name</th>
                    <th className="px-4 py-3 text-left font-semibold">Tax Type</th>
                    <th className="px-4 py-3 text-right font-semibold">Tax Rate</th>
                    <th className="px-4 py-3 text-left font-semibold">Effective Date</th>
                    <th className="px-4 py-3 text-left font-semibold">Exemption</th>
                    <th className="px-4 py-3 text-left font-semibold">Status</th>
                    {canManageTax && (
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {configs.map((cfg) => (
                    <tr key={cfg._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                        {cfg.taxCode}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{cfg.taxName}</p>
                        {cfg.description && (
                          <p className="text-xs text-slate-500 truncate max-w-xs">
                            {cfg.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{cfg.taxType}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {cfg.taxRate}%
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-xs">
                        {cfg.effectiveDate
                          ? new Date(cfg.effectiveDate).toLocaleDateString()
                          : 'Immediate'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {cfg.allowExemption !== false ? 'Supported' : 'Not Permitted'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            cfg.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {cfg.status}
                        </span>
                      </td>
                      {canManageTax && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(cfg)}
                              className="px-2.5 py-1 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(cfg)}
                              className="px-2.5 py-1 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                            >
                              <Power className="w-3.5 h-3.5" />
                              {cfg.status === 'Active' ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenHistory(cfg)}
                              className="px-2.5 py-1 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                            >
                              <History className="w-3.5 h-3.5" />
                              History
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteConfig(cfg)}
                              className="px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50 text-xs font-medium text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1"
                              title="Remove tax permanently"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Backend Tax Calculation Verification Widget */}
        {activeConfigs.length > 0 && (
          <div className="card p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-primary-600" />
              Live Backend Tax Calculation Preview
            </h2>
            <form
              onSubmit={handleRunCalculation}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Taxable Amount (AED)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={calcAmount}
                  onChange={(e) => setCalcAmount(e.target.value)}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Active Tax Configuration
                </label>
                <select
                  value={calcTaxConfigId}
                  onChange={(e) => setCalcTaxConfigId(e.target.value)}
                  className="input-field text-sm"
                >
                  {activeConfigs.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.taxName} ({c.taxCode} — {c.taxRate}%)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={calcExempt}
                    onChange={(e) => setCalcExempt(e.target.checked)}
                  />
                  Apply Approved Exemption
                </label>
                {calcExempt && (
                  <input
                    type="text"
                    value={calcExemptionReason}
                    onChange={(e) => setCalcExemptionReason(e.target.value)}
                    placeholder="Exemption reason..."
                    className="input-field text-xs py-1"
                  />
                )}
              </div>
              <button type="submit" className="btn-primary text-sm py-2">
                Calculate Tax
              </button>
            </form>

            {calcResult && (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Taxable Amount:</span>{' '}
                  <strong className="text-slate-900">{formatAED(calcResult.taxableAmount)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Effective Rate:</span>{' '}
                  <strong className="text-slate-900">{calcResult.taxRate}%</strong>
                </div>
                <div>
                  <span className="text-slate-500">Calculated Tax:</span>{' '}
                  <strong className="text-primary-700">{formatAED(calcResult.taxAmount)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Total Incl. Tax:</span>{' '}
                  <strong className="text-slate-900">{formatAED(calcResult.totalAmount)}</strong>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Tax Configuration Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingCfg ? `Edit Tax — ${editingCfg.taxCode}` : 'Add Tax Configuration'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveConfig} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tax Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={taxName}
                    onChange={(e) => setTaxName(e.target.value)}
                    placeholder="e.g., Standard Service Tax"
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tax Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={taxCode}
                    onChange={(e) => setTaxCode(e.target.value.toUpperCase())}
                    placeholder="e.g., TAX-STD"
                    className="input-field font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tax Rate (%) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    max="100"
                    step="0.01"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    placeholder="e.g., 5.00"
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tax Type <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    list="configured-tax-types"
                    value={taxType}
                    onChange={(e) => setTaxType(e.target.value)}
                    placeholder="Standard / Exempt / Custom"
                    className="input-field text-sm"
                  />
                  <datalist id="configured-tax-types">
                    <option value="Standard" />
                    <option value="Reduced" />
                    <option value="Zero-Rated" />
                    <option value="Exempt" />
                    <option value="Custom" />
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="input-field text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Effective Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="input-field text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-4">
                  <input
                    type="checkbox"
                    checked={allowExemption}
                    onChange={(e) => setAllowExemption(e.target.checked)}
                  />
                  Allow Approved Tax Exemptions
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional policy notes..."
                  className="input-field text-sm"
                />
              </div>

              {editingCfg && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Modification Reason
                  </label>
                  <input
                    type="text"
                    value={modificationReason}
                    onChange={(e) => setModificationReason(e.target.value)}
                    placeholder="Reason for updating configuration..."
                    className="input-field text-sm"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary text-sm">
                  {saving ? 'Saving...' : editingCfg ? 'Save Configuration' : 'Create Tax Config'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Immutable Audit History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Configuration History — {historyTarget.taxCode}
              </h2>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              {loadingHistory ? (
                <Loader />
              ) : historyLogs.length === 0 ? (
                <p className="text-slate-500 text-center py-6">No audit entries found.</p>
              ) : (
                historyLogs.map((log) => (
                  <div
                    key={log._id}
                    className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1"
                  >
                    <div className="flex justify-between font-semibold text-slate-800">
                      <span>{log.action}</span>
                      <span className="text-slate-500">
                        {new Date(log.modifiedAt || log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {log.previousValues ? (
                      <p className="inline-flex items-center gap-1.5 text-slate-700">
                        Rate: {log.previousValues.taxRate}% ({log.previousValues.status})
                        <ArrowRight className="w-3 h-3" />
                        <strong>
                          {log.updatedValues.taxRate}% ({log.updatedValues.status})
                        </strong>
                      </p>
                    ) : (
                      <p className="text-slate-700">
                        Created at {log.updatedValues.taxRate}% ({log.updatedValues.taxType})
                      </p>
                    )}
                    <p className="text-slate-600">
                      By: {log.modifiedBy?.fullName || log.modifiedBy?.email || 'Admin'} •{' '}
                      {log.modificationReason}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

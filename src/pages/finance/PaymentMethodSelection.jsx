import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Edit2,
  Eye,
  Info,
  Plus,
  Power,
  Search,
  Settings,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import paymentMethodService from '../../services/paymentMethodService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

export default function PaymentMethodSelection() {
  const { hasPermission } = useAuth();
  const canConfigure = hasPermission('core:settings:manage');
  const canSelect = hasPermission('finance:payments:process') || hasPermission('finance:invoices:create');

  const [activeTab, setActiveTab] = useState('selections'); // 'selections' | 'payments' | 'configs'

  // Supported business methods & configured catalog
  const [supportedChannels, setSupportedChannels] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [loadingConfigs, setLoadingConfigs] = useState(true);

  // Payment Method Selections state
  const [selections, setSelections] = useState([]);
  const [eligibleInvoices, setEligibleInvoices] = useState([]);
  const [loadingSelections, setLoadingSelections] = useState(true);
  const [selSearch, setSelSearch] = useState('');
  const [selMethodFilter, setSelMethodFilter] = useState('all');

  // Create Selection form state
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [selectedConfigId, setSelectedConfigId] = useState('');
  const [requestedAmount, setRequestedAmount] = useState('');
  const [methodReference, setMethodReference] = useState('');
  const [selectionNotes, setSelectionNotes] = useState('');
  const [savingSelection, setSavingSelection] = useState(false);

  // Detail modal
  const [detailSelection, setDetailSelection] = useState(null);

  // Existing Payments filter state
  const [existingPayments, setExistingPayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [paySearch, setPaySearch] = useState('');
  const [payMethodFilter, setPayMethodFilter] = useState('all');

  // Config modal state
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [editingCfg, setEditingCfg] = useState(null);
  const [cfgName, setCfgName] = useState('');
  const [cfgChannel, setCfgChannel] = useState('');
  const [cfgDescription, setCfgDescription] = useState('');
  const [cfgStatus, setCfgStatus] = useState('Active');
  const [savingConfig, setSavingConfig] = useState(false);

  const loadBaseData = useCallback(async () => {
    setLoadingConfigs(true);
    try {
      const [supRes, cfgRes, invRes] = await Promise.all([
        paymentMethodService.getSupportedMethods(),
        paymentMethodService.getConfigs(),
        paymentMethodService.getEligibleInvoices().catch(() => ({ data: { data: { invoices: [] } } })),
      ]);
      setSupportedChannels(supRes.data?.data?.supportedPaymentMethods || []);
      const cfgList = cfgRes.data?.data?.methods || [];
      setConfigs(cfgList);
      setEligibleInvoices(invRes.data?.data?.invoices || []);
      if (!selectedConfigId) {
        const firstActive = cfgList.find((c) => c.status === 'Active');
        if (firstActive) setSelectedConfigId(firstActive._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load payment methods');
    } finally {
      setLoadingConfigs(false);
    }
  }, [selectedConfigId]);

  const loadSelections = useCallback(async () => {
    setLoadingSelections(true);
    try {
      const params = {};
      if (selSearch.trim()) params.search = selSearch.trim();
      if (selMethodFilter !== 'all') params.paymentMethod = selMethodFilter;
      const res = await paymentMethodService.getSelections(params);
      setSelections(res.data?.data?.selections || []);
    } catch {
      // ignore if user only has settings permission
      setSelections([]);
    } finally {
      setLoadingSelections(false);
    }
  }, [selSearch, selMethodFilter]);

  const loadExistingPayments = useCallback(async () => {
    setLoadingPayments(true);
    try {
      const params = {};
      if (paySearch.trim()) params.search = paySearch.trim();
      if (payMethodFilter !== 'all') params.paymentMethod = payMethodFilter;
      const res = await paymentMethodService.getExistingPaymentsByMethod(params);
      setExistingPayments(res.data?.data?.payments || []);
    } catch {
      setExistingPayments([]);
    } finally {
      setLoadingPayments(false);
    }
  }, [paySearch, payMethodFilter]);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  useEffect(() => {
    loadSelections();
  }, [loadSelections]);

  useEffect(() => {
    if (activeTab === 'payments') {
      loadExistingPayments();
    }
  }, [activeTab, loadExistingPayments]);

  const handleInvoicePick = (invId) => {
    setSelectedInvoiceId(invId);
    const inv = eligibleInvoices.find((i) => i._id === invId);
    if (inv) {
      setRequestedAmount(String(inv.balanceDue ?? ''));
    }
  };

  const handleCreateSelection = async (e) => {
    e.preventDefault();
    if (!selectedInvoiceId || !selectedConfigId) {
      toast.error('Please select an eligible invoice and a payment method.');
      return;
    }

    setSavingSelection(true);
    try {
      await paymentMethodService.createSelection({
        invoiceId: selectedInvoiceId,
        paymentMethodConfigId: selectedConfigId,
        requestedAmount: Number(requestedAmount),
        methodReference: methodReference.trim(),
        notes: selectionNotes.trim(),
      });
      toast.success('Payment method recorded for payment request (payment unconfirmed until processed).');
      setMethodReference('');
      setSelectionNotes('');
      await Promise.all([loadSelections(), loadBaseData()]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save payment method selection');
    } finally {
      setSavingSelection(false);
    }
  };

  const openAddConfig = () => {
    setEditingCfg(null);
    setCfgName('');
    setCfgChannel(supportedChannels[0] || '');
    setCfgDescription('');
    setCfgStatus('Active');
    setConfigModalOpen(true);
  };

  const openEditConfig = (cfg) => {
    setEditingCfg(cfg);
    setCfgName(cfg.paymentMethodName || '');
    setCfgChannel(cfg.supportedBusinessMethod || '');
    setCfgDescription(cfg.description || '');
    setCfgStatus(cfg.status || 'Active');
    setConfigModalOpen(true);
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!cfgName.trim()) {
      toast.error('Payment Method Name is required.');
      return;
    }
    setSavingConfig(true);
    try {
      const payload = {
        paymentMethodName: cfgName.trim(),
        supportedBusinessMethod: cfgChannel,
        description: cfgDescription.trim(),
        status: cfgStatus,
        adminApproved: true,
      };
      if (editingCfg) {
        await paymentMethodService.updateConfig(editingCfg._id, payload);
        toast.success(`Payment method "${payload.paymentMethodName}" updated.`);
      } else {
        await paymentMethodService.createConfig(payload);
        toast.success(`Payment method "${payload.paymentMethodName}" configured.`);
      }
      setConfigModalOpen(false);
      await loadBaseData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save payment method');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleConfigStatus = async (cfg) => {
    const nextStatus = cfg.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await paymentMethodService.updateConfig(cfg._id, { status: nextStatus });
      toast.success(`${cfg.paymentMethodName} marked ${nextStatus}.`);
      await loadBaseData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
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
              to="/finance/payments"
              className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Payment Tracking
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <CreditCard className="w-6 h-6 text-primary-600" />
              Payment Method Selection &amp; Configuration
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Configure approved business payment methods, assign intended methods to eligible payment requests, and filter payments by method.
            </p>
          </div>

          {canConfigure && (
            <button
              type="button"
              onClick={openAddConfig}
              className="btn-primary inline-flex items-center gap-2 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              Configure Payment Method
            </button>
          )}
        </div>

        {/* Non-confirmation Notice */}
        <div className="card p-3.5 bg-sky-50 border-sky-200 flex items-center gap-2.5 text-xs text-sky-900">
          <Info className="w-4 h-4 text-sky-700 shrink-0" />
          <span>
            Selecting a payment method records the intended payment method and reference on an eligible request only. It does <strong>not</strong> confirm payment receipt or modify existing completed payment transactions.
          </span>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('selections')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'selections'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Payment Method Requests ({selections.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'payments'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Existing Payments by Method
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('configs')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'configs'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Settings className="w-4 h-4" />
            Configured Methods ({configs.length})
          </button>
        </div>

        {/* TAB 1: PAYMENT METHOD SELECTIONS */}
        {activeTab === 'selections' && (
          <div className="space-y-6">
            {canSelect && (
              <form onSubmit={handleCreateSelection} className="card p-5 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Select Payment Method for Eligible Payment Request
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Eligible Invoice <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={selectedInvoiceId}
                      onChange={(e) => handleInvoicePick(e.target.value)}
                      className="input-field text-sm"
                    >
                      <option value="">Select open invoice...</option>
                      {eligibleInvoices.map((inv) => (
                        <option key={inv._id} value={inv._id}>
                          {inv.invoiceNumber} — Bal: {formatAED(inv.balanceDue)} (
                          {inv.student?.fullName || inv.customer?.fullName || 'Student'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Payment Method <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={selectedConfigId}
                      onChange={(e) => setSelectedConfigId(e.target.value)}
                      className="input-field text-sm"
                    >
                      <option value="">Select active method...</option>
                      {activeConfigs.map((cfg) => (
                        <option key={cfg._id} value={cfg._id}>
                          {cfg.paymentMethodName} ({cfg.paymentMethodId})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Requested Amount (AED)
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={requestedAmount}
                      onChange={(e) => setRequestedAmount(e.target.value)}
                      placeholder="0.00"
                      className="input-field text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Method Reference / Notes
                    </label>
                    <input
                      type="text"
                      value={methodReference}
                      onChange={(e) => setMethodReference(e.target.value)}
                      placeholder="e.g., POS-DESK-1 / Wire Ref"
                      className="input-field text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <input
                    type="text"
                    value={selectionNotes}
                    onChange={(e) => setSelectionNotes(e.target.value)}
                    placeholder="Optional payment request notes..."
                    className="input-field text-sm flex-1 max-w-lg"
                  />
                  <button
                    type="submit"
                    disabled={savingSelection || activeConfigs.length === 0}
                    className="btn-primary text-sm px-5 py-2 disabled:opacity-50"
                  >
                    {savingSelection ? 'Saving Selection...' : 'Save Payment Method Selection'}
                  </button>
                </div>
              </form>
            )}

            {/* Search & Filter Selections */}
            <div className="card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={selSearch}
                  onChange={(e) => setSelSearch(e.target.value)}
                  placeholder="Search Request ID, Invoice #, Method, or Reference..."
                  className="input-field pl-9 text-sm"
                />
              </div>

              <select
                value={selMethodFilter}
                onChange={(e) => setSelMethodFilter(e.target.value)}
                className="input-field text-sm sm:w-64"
              >
                <option value="all">Filter by Any Payment Method</option>
                {configs.map((cfg) => (
                  <option key={cfg._id} value={cfg.paymentMethodName}>
                    {cfg.paymentMethodName} ({cfg.paymentMethodId})
                  </option>
                ))}
              </select>
            </div>

            {/* Selections Table */}
            <div className="card overflow-hidden">
              {loadingSelections ? (
                <div className="py-12">
                  <Loader />
                </div>
              ) : selections.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  No payment method selections found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold">Request ID</th>
                        <th className="px-4 py-3 text-left font-semibold">Invoice #</th>
                        <th className="px-4 py-3 text-left font-semibold">Student</th>
                        <th className="px-4 py-3 text-left font-semibold">Selected Method</th>
                        <th className="px-4 py-3 text-left font-semibold">Method Ref</th>
                        <th className="px-4 py-3 text-right font-semibold">Amount</th>
                        <th className="px-4 py-3 text-left font-semibold">Status</th>
                        <th className="px-4 py-3 text-right font-semibold">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {selections.map((sel) => (
                        <tr key={sel._id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                            {sel.requestId}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-primary-700">
                            {sel.invoiceNumber}
                          </td>
                          <td className="px-4 py-3 text-slate-800">
                            {sel.student?.fullName || sel.customer?.fullName || 'Student'}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-medium text-slate-900">
                              {sel.paymentMethodName}
                            </span>{' '}
                            <span className="text-xs font-mono text-slate-400">
                              ({sel.paymentMethodId})
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {sel.methodReference || '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {formatAED(sel.requestedAmount)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                              {sel.status} (Unconfirmed)
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setDetailSelection(sel)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: EXISTING PAYMENTS FILTERED BY PAYMENT METHOD */}
        {activeTab === 'payments' && (
          <div className="space-y-4">
            <div className="card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={paySearch}
                  onChange={(e) => setPaySearch(e.target.value)}
                  placeholder="Search Transaction ID, Invoice #, or Customer..."
                  className="input-field pl-9 text-sm"
                />
              </div>

              <select
                value={payMethodFilter}
                onChange={(e) => setPayMethodFilter(e.target.value)}
                className="input-field text-sm sm:w-64"
              >
                <option value="all">All Supported Methods</option>
                {supportedChannels.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            </div>

            <div className="card overflow-hidden">
              {loadingPayments ? (
                <div className="py-12">
                  <Loader />
                </div>
              ) : existingPayments.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  No existing payment transactions matched this payment method filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold">Transaction ID</th>
                        <th className="px-4 py-3 text-left font-semibold">Invoice #</th>
                        <th className="px-4 py-3 text-left font-semibold">Customer</th>
                        <th className="px-4 py-3 text-left font-semibold">Payment Method</th>
                        <th className="px-4 py-3 text-right font-semibold">Amount</th>
                        <th className="px-4 py-3 text-left font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {existingPayments.map((p) => (
                        <tr key={p._id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                            {p.transactionId}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-primary-700">
                            {p.invoice?.invoiceNumber || '—'}
                          </td>
                          <td className="px-4 py-3">{p.customer?.fullName || 'Customer'}</td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {p.paymentMethod}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {formatAED(p.amount)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: CONFIGURE PAYMENT METHODS */}
        {activeTab === 'configs' && (
          <div className="card overflow-hidden">
            {loadingConfigs ? (
              <div className="py-12">
                <Loader />
              </div>
            ) : configs.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <CreditCard className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm text-slate-500">
                  No payment methods configured yet. Configure business-supported or admin-approved payment methods.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Payment Method ID</th>
                      <th className="px-4 py-3 text-left font-semibold">Payment Method Name</th>
                      <th className="px-4 py-3 text-left font-semibold">Supported Channel</th>
                      <th className="px-4 py-3 text-left font-semibold">Description</th>
                      <th className="px-4 py-3 text-left font-semibold">Created Date</th>
                      <th className="px-4 py-3 text-left font-semibold">Status</th>
                      {canConfigure && (
                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {configs.map((cfg) => (
                      <tr key={cfg._id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                          {cfg.paymentMethodId}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {cfg.paymentMethodName}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {cfg.supportedBusinessMethod || 'Admin Approved'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                          {cfg.description || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {new Date(cfg.createdAt).toLocaleDateString()}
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
                        {canConfigure && (
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditConfig(cfg)}
                                className="px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                              >
                                <Edit2 className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleConfigStatus(cfg)}
                                className="px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                              >
                                <Power className="w-3.5 h-3.5" />
                                {cfg.status === 'Active' ? 'Deactivate' : 'Activate'}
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
        )}
      </div>

      {/* Add / Edit Payment Method Config Modal */}
      {configModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                {editingCfg ? `Edit ${editingCfg.paymentMethodId}` : 'Configure Payment Method'}
              </h2>
              <button
                type="button"
                onClick={() => setConfigModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveConfig} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Method Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  list="business-supported-methods"
                  value={cfgName}
                  onChange={(e) => setCfgName(e.target.value)}
                  placeholder="e.g., Bank Transfer"
                  className="input-field text-sm"
                />
                <datalist id="business-supported-methods">
                  {supportedChannels.map((ch) => (
                    <option key={ch} value={ch} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Business-Supported Channel
                </label>
                <select
                  value={cfgChannel}
                  onChange={(e) => setCfgChannel(e.target.value)}
                  className="input-field text-sm"
                >
                  <option value="">Admin-Approved Method</option>
                  {supportedChannels.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={cfgDescription}
                  onChange={(e) => setCfgDescription(e.target.value)}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={cfgStatus}
                  onChange={(e) => setCfgStatus(e.target.value)}
                  className="input-field text-sm"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfigModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button type="submit" disabled={savingConfig} className="btn-primary text-sm">
                  {savingConfig ? 'Saving...' : 'Save Method'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Payment Details Modal */}
      {detailSelection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Payment Request Details — {detailSelection.requestId}
              </h2>
              <button
                type="button"
                onClick={() => setDetailSelection(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-sm">
              <p>
                <strong>Invoice:</strong> {detailSelection.invoiceNumber}
              </p>
              <p>
                <strong>Student:</strong>{' '}
                {detailSelection.student?.fullName || detailSelection.customer?.fullName}
              </p>
              <p>
                <strong>Requested Amount:</strong> {formatAED(detailSelection.requestedAmount)}
              </p>
              <p>
                <strong>Selected Payment Method:</strong> {detailSelection.paymentMethodName} (
                <span className="font-mono">{detailSelection.paymentMethodId}</span>)
              </p>
              <p>
                <strong>Method Reference:</strong> {detailSelection.methodReference || '—'}
              </p>
              <p>
                <strong>Confirmation Status:</strong>{' '}
                <span className="text-amber-700 font-semibold">
                  Not Confirmed ({detailSelection.status})
                </span>
              </p>
              <p>
                <strong>Selected By:</strong>{' '}
                {detailSelection.selectedBy?.fullName || detailSelection.selectedBy?.email}
              </p>
              {detailSelection.notes && (
                <p>
                  <strong>Notes:</strong> {detailSelection.notes}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

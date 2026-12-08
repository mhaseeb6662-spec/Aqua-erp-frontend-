import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  History,
  Plus,
  Power,
  ShieldCheck,
  Zap,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import leadPaymentAutomationService from '../../services/leadPaymentAutomationService';
import { useAuth } from '../../context/AuthContext';

export default function LeadPaymentAutomation() {
  const { hasPermission } = useAuth();
  const canConfigure = hasPermission('core:settings:manage');

  const [activeTab, setActiveTab] = useState('audits'); // 'audits' | 'mappings' | 'events'
  const [meta, setMeta] = useState({ pipelineStages: [], eventTypes: [] });
  const [mappings, setMappings] = useState([]);
  const [audits, setAudits] = useState([]);
  const [eventLogs, setEventLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add Mapping modal
  const [modalOpen, setModalOpen] = useState(false);
  const [eventType, setEventType] = useState('PAYMENT_CONFIRMED');
  const [targetStage, setTargetStage] = useState('won');
  const [fromStages, setFromStages] = useState([]);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [metaRes, mapRes, audRes, evtRes] = await Promise.all([
        leadPaymentAutomationService.getMeta(),
        leadPaymentAutomationService.getMappings(),
        leadPaymentAutomationService.getAuditHistory(),
        leadPaymentAutomationService.getEventLogs(),
      ]);
      const metaData = metaRes.data?.data || { pipelineStages: [], eventTypes: [] };
      setMeta(metaData);
      if (metaData.pipelineStages?.length > 0 && !metaData.pipelineStages.includes(targetStage)) {
        setTargetStage(metaData.pipelineStages[0]);
      }
      setMappings(mapRes.data?.data?.mappings || []);
      setAudits(audRes.data?.data?.audits || []);
      setEventLogs(evtRes.data?.data?.logs || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load lead payment automation data');
    } finally {
      setLoading(false);
    }
  }, [targetStage]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleFromStage = (stage) => {
    setFromStages((prev) =>
      prev.includes(stage) ? prev.filter((s) => s !== stage) : [...prev, stage]
    );
  };

  const handleSaveMapping = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await leadPaymentAutomationService.createMapping({
        eventType,
        fromStages,
        targetStage,
        description: description.trim(),
        isActive: true,
      });
      toast.success('Administrator payment-to-lead status mapping saved.');
      setModalOpen(false);
      setDescription('');
      setFromStages([]);
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save mapping');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMapping = async (m) => {
    try {
      await leadPaymentAutomationService.updateMapping(m._id, { isActive: !m.isActive });
      toast.success(`Mapping marked ${!m.isActive ? 'Active' : 'Inactive'}.`);
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update mapping');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/leads"
              className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Leads
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <Zap className="w-6 h-6 text-primary-600" />
              Lead Status Automation (Confirmed Payments)
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Administrator-configured mapping from verified payment events to CRM Lead stages, with idempotent webhook handling and immutable audit history.
            </p>
          </div>

          {canConfigure && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="btn-primary inline-flex items-center gap-2 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              Add Status Mapping
            </button>
          )}
        </div>

        {/* Security Banner */}
        <div className="card p-3.5 bg-emerald-50 border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-900">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            Only cryptographically verified webhook confirmations and settled Completed payment transactions trigger updates. Generated links, Pending, and Failed payments never change Lead statuses.
          </span>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('audits')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 inline-flex items-center gap-1.5 ${
              activeTab === 'audits'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4" />
            Lead Status Audit History ({audits.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mappings')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 inline-flex items-center gap-1.5 ${
              activeTab === 'mappings'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            Approved Mappings ({mappings.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 inline-flex items-center gap-1.5 ${
              activeTab === 'events'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-4 h-4" />
            Payment Event Security Log ({eventLogs.length})
          </button>
        </div>

        {loading ? (
          <div className="card py-12">
            <Loader />
          </div>
        ) : activeTab === 'audits' ? (
          <div className="card overflow-hidden">
            {audits.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No automated lead status transitions recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Updated Date</th>
                      <th className="px-4 py-3 text-left">Lead</th>
                      <th className="px-4 py-3 text-left">Status Change</th>
                      <th className="px-4 py-3 text-left">Invoice Ref</th>
                      <th className="px-4 py-3 text-left">Payment Ref</th>
                      <th className="px-4 py-3 text-left">Source</th>
                      <th className="px-4 py-3 text-left">Automation Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {audits.map((a) => (
                      <tr key={a._id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {new Date(a.updatedDate || a.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {a.lead?.fullName || a.leadName}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1">
                            <span className="text-slate-500">{a.previousLeadStatus}</span>
                            <ArrowRight className="w-3 h-3 text-slate-400" />
                            <strong className="text-primary-700">{a.newLeadStatus}</strong>
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono">{a.invoiceReference || '—'}</td>
                        <td className="px-4 py-3 font-mono">{a.paymentReference}</td>
                        <td className="px-4 py-3">{a.paymentConfirmationSource}</td>
                        <td className="px-4 py-3 font-mono text-slate-600">
                          {a.updatedByOrAutomationRef}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeTab === 'mappings' ? (
          <div className="card overflow-hidden">
            {mappings.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No payment-to-lead mappings configured yet. Add an approved rule so confirmed payments map cleanly to CRM Lead stages.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Payment Event</th>
                      <th className="px-4 py-3 text-left">Eligible From Stages</th>
                      <th className="px-4 py-3 text-left">Target Lead Status</th>
                      <th className="px-4 py-3 text-left">Description</th>
                      <th className="px-4 py-3 text-left">Status</th>
                      {canConfigure && <th className="px-4 py-3 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {mappings.map((m) => (
                      <tr key={m._id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">
                          {m.eventType}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {m.fromStages?.length > 0 ? m.fromStages.join(', ') : 'Any eligible stage'}
                        </td>
                        <td className="px-4 py-3 font-semibold text-primary-700">{m.targetStage}</td>
                        <td className="px-4 py-3 text-slate-600">{m.description || '—'}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-medium ${
                              m.isActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {m.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        {canConfigure && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleMapping(m)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50"
                            >
                              <Power className="w-3 h-3" />
                              {m.isActive ? 'Disable' : 'Enable'}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Processed At</th>
                    <th className="px-4 py-3 text-left">Provider</th>
                    <th className="px-4 py-3 text-left">Event</th>
                    <th className="px-4 py-3 text-left">Signature</th>
                    <th className="px-4 py-3 text-left">Outcome</th>
                    <th className="px-4 py-3 text-left">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {eventLogs.map((l) => (
                    <tr key={l._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {new Date(l.processedAt || l.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-medium">{l.provider}</td>
                      <td className="px-4 py-3 font-mono">{l.eventType}</td>
                      <td className="px-4 py-3">
                        {l.signatureVerified ? 'Verified' : 'Rejected'}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold">{l.outcome}</td>
                      <td className="px-4 py-3 text-slate-600">{l.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Add Administrator Status Mapping
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMapping} className="p-5 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Event Trigger
                </label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  className="input-field"
                >
                  {(meta.eventTypes || ['PAYMENT_CONFIRMED', 'PAYMENT_REFUNDED', 'PAYMENT_REVERSED']).map(
                    (et) => (
                      <option key={et} value={et}>
                        {et}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target CRM Lead Status
                </label>
                <select
                  value={targetStage}
                  onChange={(e) => setTargetStage(e.target.value)}
                  className="input-field"
                >
                  {meta.pipelineStages.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Eligible From Stages (Leave unchecked for Any Stage)
                </label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {meta.pipelineStages.map((st) => (
                    <label key={st} className="inline-flex items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        checked={fromStages.includes(st)}
                        onChange={() => toggleFromStage(st)}
                      />
                      {st}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional rule note..."
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary text-xs">
                  {saving ? 'Saving...' : 'Save Mapping'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

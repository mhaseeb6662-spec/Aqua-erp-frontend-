import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  History,
  Link as LinkIcon,
  Mail,
  MessageSquare,
  Search,
  Send,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import paymentLinkShareService from '../../services/paymentLinkShareService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

const DELIVERY_BADGE = {
  SENT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  PREPARED: 'bg-sky-50 text-sky-700 border-sky-200',
};

export default function PaymentLinkSharing() {
  const { hasPermission } = useAuth();
  const canShare =
    hasPermission('finance:payments:process') || hasPermission('finance:invoices:update');

  const [integrationStatus, setIntegrationStatus] = useState(null);
  const [eligibleInvoices, setEligibleInvoices] = useState([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [activeLink, setActiveLink] = useState(null);
  const [provider, setProvider] = useState('ERP Checkout');
  const [expiresInHours, setExpiresInHours] = useState('72');
  const [generatingLink, setGeneratingLink] = useState(false);

  const [customMessage, setCustomMessage] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);

  // History filters
  const [histSearch, setHistSearch] = useState('');
  const [histChannel, setHistChannel] = useState('all');

  const loadInitial = useCallback(async () => {
    setLoadingInvoices(true);
    try {
      const [intRes, invRes] = await Promise.all([
        paymentLinkShareService.getIntegrationStatus(),
        paymentLinkShareService.getEligibleInvoices(),
      ]);
      setIntegrationStatus(intRes.data?.data || null);
      setEligibleInvoices(invRes.data?.data?.invoices || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load payment link sharing data');
    } finally {
      setLoadingInvoices(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const params = {};
      if (histSearch.trim()) params.search = histSearch.trim();
      if (histChannel !== 'all') params.channel = histChannel;
      const res = await paymentLinkShareService.getHistory(params);
      setHistory(res.data?.data?.history || []);
    } catch {
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [histSearch, histChannel]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleInvoiceChange = (invId) => {
    setSelectedInvoiceId(invId);
    const inv = eligibleInvoices.find((i) => i._id === invId) || null;
    setSelectedInvoice(inv);
    setActiveLink(inv?.activePaymentLink || null);
  };

  const handleGenerateLink = async () => {
    if (!selectedInvoiceId) {
      toast.error('Please select an eligible invoice.');
      return;
    }
    setGeneratingLink(true);
    try {
      const res = await paymentLinkShareService.generateOrRetrieveLink({
        invoiceId: selectedInvoiceId,
        provider,
        expiresInHours: Number(expiresInHours) || 72,
      });
      setActiveLink(res.data?.data?.paymentLink || null);
      toast.success(
        res.data?.data?.reused
          ? 'Retrieved active invoice payment link.'
          : 'Generated new payment link for invoice.'
      );
      await loadInitial();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate payment link.');
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleShareEmail = async () => {
    if (!selectedInvoiceId || !activeLink?._id) {
      toast.error('Generate or select a valid payment link first.');
      return;
    }
    setSendingEmail(true);
    try {
      await paymentLinkShareService.shareByEmail({
        invoiceId: selectedInvoiceId,
        paymentLinkId: activeLink._id,
        customMessage: customMessage.trim(),
      });
      toast.success('Payment link sent by Email.');
      await loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Email delivery failed (logged in history).');
      await loadHistory();
    } finally {
      setSendingEmail(false);
    }
  };

  const handleShareWhatsApp = async (mode = 'api') => {
    if (!selectedInvoiceId || !activeLink?._id) {
      toast.error('Generate or select a valid payment link first.');
      return;
    }
    setSendingWhatsApp(true);
    try {
      const res = await paymentLinkShareService.shareByWhatsApp({
        invoiceId: selectedInvoiceId,
        paymentLinkId: activeLink._id,
        customMessage: customMessage.trim(),
        deliveryMode: mode,
      });
      if (mode === 'prepare_only' && res.data?.data?.waShareUrl) {
        toast.success('WhatsApp message prepared.');
        window.open(res.data.data.waShareUrl, '_blank', 'noopener,noreferrer');
      } else {
        toast.success('Payment link sent via WhatsApp Cloud API.');
      }
      await loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'WhatsApp dispatch failed (logged in history).');
      await loadHistory();
    } finally {
      setSendingWhatsApp(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <Link
            to="/finance/invoices"
            className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Invoice Management
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Send className="w-6 h-6 text-primary-600" />
            Email &amp; WhatsApp Payment Link Sharing
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Generate verified invoice payment links and share them through configured Email or WhatsApp providers. Sharing a link does not mark the invoice as paid.
          </p>
        </div>

        {/* Integration Diagnostics Banner */}
        {integrationStatus && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className={`card p-3.5 text-xs flex items-start gap-2.5 ${
                integrationStatus.email?.configured
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {integrationStatus.email?.configured ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-semibold">
                  Email Integration: {integrationStatus.email?.provider}
                </p>
                {!integrationStatus.email?.configured && (
                  <p className="mt-0.5">
                    Requires live SMTP credentials ({integrationStatus.email?.missingRequirements.join(', ')}). Missing credentials report FAILED honestly in Message History.
                  </p>
                )}
              </div>
            </div>

            <div
              className={`card p-3.5 text-xs flex items-start gap-2.5 ${
                integrationStatus.whatsapp?.configured
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {integrationStatus.whatsapp?.configured ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-semibold">
                  WhatsApp Integration: {integrationStatus.whatsapp?.provider}
                </p>
                {!integrationStatus.whatsapp?.configured && (
                  <p className="mt-0.5">
                    API dispatch requires {integrationStatus.whatsapp?.missingRequirements.join(', ')}. Use &quot;Prepare WhatsApp Web Share&quot; if sharing manually.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Link Generation & Share Controls */}
        {loadingInvoices ? (
          <div className="card py-12">
            <Loader />
          </div>
        ) : (
          <div className="card p-5 space-y-5">
            <h2 className="text-base font-semibold text-slate-900">
              1. Select Eligible Invoice &amp; Payment Link
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Eligible Open Invoice
                </label>
                <select
                  value={selectedInvoiceId}
                  onChange={(e) => handleInvoiceChange(e.target.value)}
                  className="input-field text-sm"
                >
                  <option value="">Select eligible invoice...</option>
                  {eligibleInvoices.map((inv) => (
                    <option key={inv._id} value={inv._id}>
                      {inv.invoiceNumber} — {formatAED(inv.balanceDue)} (
                      {inv.studentContact?.fullName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Approved Link Provider
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="input-field text-sm"
                >
                  <option value="ERP Checkout">ERP Payment Link</option>
                  {(integrationStatus?.paymentGateways?.configuredProviders || []).map((p) => (
                    <option key={p} value={p}>
                      {p} Gateway Checkout
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Expiry (Hours)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={expiresInHours}
                    onChange={(e) => setExpiresInHours(e.target.value)}
                    className="input-field text-sm"
                  />
                </div>
                {canShare && (
                  <button
                    type="button"
                    disabled={!selectedInvoiceId || generatingLink}
                    onClick={handleGenerateLink}
                    className="btn-primary text-sm py-2 inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <LinkIcon className="w-4 h-4" />
                    {generatingLink ? 'Working...' : activeLink ? 'Retrieve Link' : 'Generate Link'}
                  </button>
                )}
              </div>
            </div>

            {selectedInvoice && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-slate-800">Student &amp; Invoice Details</p>
                  <p>
                    Student: <strong>{selectedInvoice.studentContact?.fullName}</strong>{' '}
                    {selectedInvoice.studentContact?.studentCode
                      ? `(${selectedInvoice.studentContact.studentCode})`
                      : ''}
                  </p>
                  <p>Email: {selectedInvoice.studentContact?.email || 'Not registered'}</p>
                  <p>WhatsApp Contact: {selectedInvoice.studentContact?.phone || 'Not registered'}</p>
                  <p>
                    Balance Due: <strong>{formatAED(selectedInvoice.balanceDue)}</strong> (Status:{' '}
                    {selectedInvoice.status})
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="font-semibold text-slate-800">Generated Payment Link</p>
                  {activeLink ? (
                    <>
                      <p className="font-mono text-primary-700 break-all">
                        {activeLink.paymentUrl}
                      </p>
                      <p className="text-slate-500">
                        Ref: {activeLink.linkId} • Provider: {activeLink.provider} • Expiry:{' '}
                        {activeLink.expiresAt
                          ? new Date(activeLink.expiresAt).toLocaleString()
                          : 'No expiry'}
                      </p>
                    </>
                  ) : (
                    <p className="text-slate-500">
                      Click &quot;Generate Link&quot; to create an active payment link for this invoice.
                    </p>
                  )}
                </div>
              </div>
            )}

            {canShare && activeLink && (
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Optional Custom Message Note
                  </label>
                  <input
                    type="text"
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder="Optional note to include in Email or WhatsApp message..."
                    className="input-field text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={sendingEmail || !selectedInvoice?.studentContact?.email}
                    onClick={handleShareEmail}
                    className="px-4 py-2 rounded-lg bg-sky-600 text-white hover:bg-sky-700 text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Mail className="w-4 h-4" />
                    {sendingEmail ? 'Sending Email...' : 'Send via Email'}
                  </button>

                  <button
                    type="button"
                    disabled={sendingWhatsApp || !selectedInvoice?.studentContact?.phone}
                    onClick={() => handleShareWhatsApp('api')}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {sendingWhatsApp ? 'Sending...' : 'Send via WhatsApp API'}
                  </button>

                  <button
                    type="button"
                    disabled={sendingWhatsApp || !selectedInvoice?.studentContact?.phone}
                    onClick={() => handleShareWhatsApp('prepare_only')}
                    className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Prepare WhatsApp Web Share
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Message History Table */}
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-primary-600" />
              Payment Link Sharing History ({history.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={histSearch}
                  onChange={(e) => setHistSearch(e.target.value)}
                  placeholder="Search invoice # or recipient..."
                  className="input-field pl-8 text-xs py-1.5"
                />
              </div>
              <select
                value={histChannel}
                onChange={(e) => setHistChannel(e.target.value)}
                className="input-field text-xs py-1.5"
              >
                <option value="all">All Channels</option>
                <option value="Email">Email</option>
                <option value="WhatsApp">WhatsApp</option>
              </select>
            </div>
          </div>

          {loadingHistory ? (
            <div className="py-10">
              <Loader />
            </div>
          ) : history.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No payment link sharing logs recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">Sending Date</th>
                    <th className="px-4 py-3 text-left font-semibold">Invoice Ref</th>
                    <th className="px-4 py-3 text-left font-semibold">Student ID</th>
                    <th className="px-4 py-3 text-left font-semibold">Channel</th>
                    <th className="px-4 py-3 text-left font-semibold">Recipient</th>
                    <th className="px-4 py-3 text-left font-semibold">Payment Link</th>
                    <th className="px-4 py-3 text-left font-semibold">Status</th>
                    <th className="px-4 py-3 text-left font-semibold">Error Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {history.map((h) => (
                    <tr key={h._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {new Date(h.sendingDate || h.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                        {h.invoiceReference}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                        {h.studentIdentifier || '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold">{h.channel}</td>
                      <td className="px-4 py-3 text-slate-700">{h.recipient}</td>
                      <td className="px-4 py-3 font-mono text-primary-700 max-w-xs truncate">
                        {h.paymentLink}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium border ${
                            DELIVERY_BADGE[h.deliveryStatus] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {h.deliveryStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-rose-700 max-w-xs truncate">
                        {h.errorDetails || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

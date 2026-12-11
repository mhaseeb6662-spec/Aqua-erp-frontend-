import { useState } from 'react';
import { X, Link2, Copy, CheckCircle2, Mail, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import paymentService from '../../services/paymentService';

const emptyForm = { amount: '', description: '', expiresAt: '', preferredGateway: 'PayTabs' };

export default function PaymentLinkModal({
  open,
  onClose,
  onSaved,
  customerId = null,
  leadId = null,
  recipientEmail = '',
  recipientPhone = '',
  recipientName = '',
}) {
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [generatedLink, setGeneratedLink] = useState(null);

  if (!open) return null;

  const handleClose = () => {
    setGeneratedLink(null);
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        amount: Number(form.amount),
        description: form.description,
        preferredGateway: form.preferredGateway,
        ...(form.expiresAt ? { expiresAt: form.expiresAt } : {}),
        ...(customerId ? { customerId } : {}),
        ...(leadId ? { leadId } : {}),
      };
      const res = await paymentService.generatePaymentLink(payload);
      const data = res.data?.data;
      const payUrl =
        data?.paymentUrl ||
        (data?.token ? `${window.location.origin}/pay/${data.token}` : '');
      setGeneratedLink({ ...data, paymentUrl: payUrl });
      toast.success(
        leadId
          ? 'Payment link generated — lead updated to Proposal Sent.'
          : 'Payment link generated.'
      );
      setForm(emptyForm);
      if (onSaved) onSaved(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate payment link.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedLink?.paymentUrl) return;
    try {
      await navigator.clipboard.writeText(generatedLink.paymentUrl);
      toast.success('Payment link copied to clipboard!');
    } catch {
      toast.error('Unable to copy automatically.');
    }
  };

  const handleShareWhatsApp = () => {
    if (!generatedLink?.paymentUrl) return;
    const msg = `Hello ${recipientName || 'there'}, please use this payment link (AED ${Number(generatedLink.amount || 0).toFixed(2)}) via Aqua Fishing Hub: ${generatedLink.paymentUrl}`;
    const phoneDigits = String(recipientPhone || '').replace(/[^0-9]/g, '');
    const waUrl = phoneDigits
      ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShareEmail = () => {
    if (!generatedLink?.paymentUrl) return;
    const subject = encodeURIComponent(`Aqua Fishing Hub Payment Link (AED ${Number(generatedLink.amount || 0).toFixed(2)})`);
    const body = encodeURIComponent(
      `Hello ${recipientName || ''},\n\nPlease complete your payment of AED ${Number(generatedLink.amount || 0).toFixed(2)} using the secure link below:\n${generatedLink.paymentUrl}\n\nThank you,\nAqua Fishing Academy`
    );
    window.location.href = `mailto:${recipientEmail || ''}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-marine-dark/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md animate-rise rounded-2xl bg-white p-6 shadow-pop">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-marine">
            <Link2 className="h-5 w-5 text-tide" />
            {generatedLink ? 'Share payment link' : 'Generate payment link'}
          </h3>
          <button onClick={handleClose} className="text-ink/40 hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>

        {generatedLink ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                Payment Link Ready (AED {Number(generatedLink.amount || 0).toFixed(2)})
              </div>
              {leadId && (
                <p className="mt-1 text-emerald-700">
                  Pipeline stage is set to <strong>Proposal Sent</strong> and will automatically move to <strong>Won</strong> upon payment confirmation.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs font-mono break-all text-slate-700">
              {generatedLink.paymentUrl}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
              <button
                type="button"
                onClick={handleShareEmail}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
              >
                <Mail className="h-3.5 w-3.5" /> Email
              </button>
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </button>
            </div>

            <div className="flex justify-end pt-2">
              <button type="button" onClick={handleClose} className="btn-primary">
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label-field">Amount (Dirhams / AED) *</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  AED
                </span>
                <input
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  className="input-field !pl-14"
                  placeholder="e.g. 750"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="label-field">Payment Gateway / Method</label>
              <select
                className="input-field"
                value={form.preferredGateway}
                onChange={(e) => setForm({ ...form, preferredGateway: e.target.value })}
              >
                <option value="PayTabs">PayTabs</option>
                <option value="TotalPay">TotalPay</option>
                <option value="Tabby">Tabby</option>
              </select>
            </div>
            <div>
              <label className="label-field">Description *</label>
              <input
                required
                className="input-field"
                placeholder="e.g. Open Water Diver course — deposit"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field">Expires on</label>
              <input
                type="date"
                className="input-field"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={handleClose} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={loading} className="btn-primary">
                {loading ? 'Generating...' : 'Generate link'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

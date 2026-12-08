import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  CreditCard,
  Lock,
  CheckCircle2,
  AlertCircle,
  Clock,
  Phone,
  Mail,
  ShieldCheck,
  Building,
  ArrowRight,
  ExternalLink,
  Receipt,
  HelpCircle
} from 'lucide-react';
import AcademyLogo from '../../components/common/AcademyLogo';
import paymentService from '../../services/paymentService';
import { formatAED } from '../../utils/currency';
import toast from 'react-hot-toast';

export default function PublicPaymentLinkPage() {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const [linkData, setLinkData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedGateway, setSelectedGateway] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const isCompletedParam = searchParams.get('completed') === 'true' || searchParams.get('paytabs_success') === 'true';

  useEffect(() => {
    if (!token) {
      setError('Invalid or missing payment link token.');
      setLoading(false);
      return;
    }

    const fetchLink = async () => {
      try {
        setLoading(true);
        const res = await paymentService.getPublicPaymentLink(token);
        const data = res.data?.data || null;
        setLinkData(data);

        const gateways = data?.availableGateways || [];
        if (gateways.length > 0) {
          setSelectedGateway(gateways[0]);
        } else {
          setSelectedGateway('PayTabs');
        }

        // Auto-confirm if redirected back from genuine gateway completion
        if (isCompletedParam && data?.status === 'pending') {
          if (searchParams.get('mock_paytabs') === 'true') {
            toast.error('Payment was not completed on the gateway.');
            return;
          }
          const respStatus = searchParams.get('respStatus');
          if (respStatus && respStatus !== 'A') {
            toast.error('Payment was not authorised by your card or was cancelled.');
            return;
          }
          try {
            const detectedGateway = searchParams.get('tabby_success')
              ? 'Tabby'
              : (searchParams.get('totalpay_success') ? 'TotalPay' : (searchParams.get('paytabs_success') ? 'PayTabs' : 'Online Gateway'));
            const referenceId = searchParams.get('tranRef') || searchParams.get('tran_ref') || token;

            await paymentService.confirmPublicPaymentLink(token, {
              gateway: detectedGateway,
              reference: referenceId,
            });
            const refreshed = await paymentService.getPublicPaymentLink(token);
            setLinkData(refreshed.data?.data || data);
            toast.success('Payment completed successfully!');
          } catch (confirmErr) {
            console.error('Confirmation error:', confirmErr);
          }
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Payment link not found or no longer accessible.');
      } finally {
        setLoading(false);
      }
    };

    fetchLink();
  }, [token, isCompletedParam]);

  const handlePayNow = async (e) => {
    e.preventDefault();
    if (!selectedGateway) {
      return toast.error('Please select a payment method.');
    }

    setIsProcessing(true);
    try {
      const returnUrl = `${window.location.origin}/l/${token}?completed=true`;
      const res = await paymentService.createPublicCheckoutSession(token, {
        providerName: selectedGateway,
        returnUrl,
      });

      const { checkoutUrl } = res.data?.data || {};
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
      } else {
        toast.error('Payment gateway could not generate checkout session. Please try another method or contact administration.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Unable to initialize checkout session. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="w-12 h-12 border-4 border-tide border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-sm font-bold text-marine animate-pulse">Loading secure checkout...</p>
      </div>
    );
  }

  if (error || !linkData) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 shadow-card border border-slate-200/80 text-center">
          <div className="flex justify-center mb-6">
            <AcademyLogo variant="login" />
          </div>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500 mb-4">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold text-marine mb-2">Payment Link Not Found</h2>
          <p className="text-sm text-slate-500 leading-relaxed mb-6">
            {error || 'This payment link is invalid or may have been deleted.'}
          </p>
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100 text-xs text-slate-600 mb-6 space-y-2">
            <p className="font-semibold text-marine">Need assistance?</p>
            <p>Please contact Aqua Fishing Academy team directly:</p>
            <div className="flex items-center justify-center gap-4 pt-1 font-bold text-tide">
              <a href="tel:+971500000000" className="flex items-center gap-1 hover:underline">
                <Phone className="h-3.5 w-3.5" /> Call Support
              </a>
              <a href="mailto:info@aquafishingacademy.com" className="flex items-center gap-1 hover:underline">
                <Mail className="h-3.5 w-3.5" /> Email
              </a>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center justify-center rounded-xl bg-marine px-5 py-2.5 text-xs font-bold text-white hover:bg-marine-light transition"
          >
            Go to Academy Portal
          </Link>
        </div>
      </div>
    );
  }

  const isPaid = linkData.status === 'paid';
  const isExpired = linkData.status === 'expired';
  const isCancelled = linkData.status === 'cancelled';

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100/80 via-white to-slate-100/50 flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      {/* Top Header */}
      <header className="mx-auto w-full max-w-2xl flex items-center justify-between pb-6">
        <div className="flex items-center gap-3">
          <AcademyLogo variant="login" className="h-12 w-auto" />
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 shadow-2xs border border-slate-200 text-xs font-semibold text-slate-600">
          <Lock className="h-3.5 w-3.5 text-emerald-600" />
          <span>256-Bit SSL Encrypted</span>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto w-full max-w-2xl">
        <div className="overflow-hidden rounded-3xl bg-white shadow-pop border border-slate-200/80">
          {/* Card Top Brand Banner */}
          <div className="border-b border-marine/10 bg-marine px-6 py-6 text-white sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-block rounded-md bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-tide-light">
                  Official Payment Portal
                </span>
                <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
                  Aqua Fishing Academy
                </h1>
                <p className="text-xs text-white/80 mt-0.5">Fujairah &amp; Dubai, United Arab Emirates</p>
              </div>

              <div className="text-right">
                <span className="block text-[10px] uppercase font-bold text-white/70">Total Amount</span>
                <span className="font-display text-2xl sm:text-3xl font-extrabold text-sandbar">
                  {formatAED(linkData.amount)}
                </span>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Status: PAID */}
            {isPaid && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 p-6 text-center space-y-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h2 className="text-xl font-bold text-emerald-950">Payment Completed Successfully!</h2>
                <p className="text-sm text-emerald-800 max-w-md mx-auto">
                  Thank you! We have confirmed your payment of{' '}
                  <span className="font-bold text-emerald-950">{formatAED(linkData.amount)}</span> for{' '}
                  <span className="font-bold text-emerald-950">{linkData.description}</span>.
                </p>
                {linkData.paidAt && (
                  <p className="text-xs text-emerald-700/80">
                    Paid on {new Date(linkData.paidAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                )}
                <div className="pt-2">
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-emerald-800 border border-emerald-200 shadow-2xs">
                    <Receipt className="h-4 w-4 text-emerald-600" /> Receipt confirmed in academy records
                  </span>
                </div>
              </div>
            )}

            {/* Status: EXPIRED */}
            {isExpired && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-6 text-center space-y-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500 text-white">
                  <Clock className="h-8 w-8" />
                </div>
                <h2 className="text-xl font-bold text-amber-950">This Payment Link Has Expired</h2>
                <p className="text-sm text-amber-900 max-w-md mx-auto">
                  This payment link expired on{' '}
                  {linkData.expiresAt ? new Date(linkData.expiresAt).toLocaleDateString() : 'its due date'}. Please contact our academy to receive a new payment link.
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <a
                    href="https://wa.me/971500000000"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition"
                  >
                    Contact on WhatsApp
                  </a>
                  <a
                    href="mailto:info@aquafishingacademy.com"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 transition"
                  >
                    Email Academy
                  </a>
                </div>
              </div>
            )}

            {/* Status: CANCELLED */}
            {isCancelled && (
              <div className="rounded-2xl bg-slate-100 border border-slate-300 p-6 text-center space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-300 text-slate-700">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-800">This Payment Link Has Been Cancelled</h2>
                <p className="text-xs text-slate-500">
                  This invoice or link was cancelled by administration. Please reach out if you have any questions.
                </p>
              </div>
            )}

            {/* Payment Summary Box */}
            <div className="rounded-2xl bg-slate-50/80 p-5 border border-slate-200/60 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Order &amp; Customer Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-xs text-slate-500 block">Description / Course</span>
                  <span className="font-bold text-marine">{linkData.description}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Student / Customer</span>
                  <span className="font-bold text-marine">
                    {linkData.customer?.fullName || 'Valued Customer'}
                  </span>
                </div>
                {linkData.customer?.email && (
                  <div>
                    <span className="text-xs text-slate-500 block">Email Address</span>
                    <span className="font-medium text-slate-700">{linkData.customer.email}</span>
                  </div>
                )}
                {linkData.customer?.phone && (
                  <div>
                    <span className="text-xs text-slate-500 block">Contact Phone</span>
                    <span className="font-medium text-slate-700">{linkData.customer.phone}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Status: PENDING -> Payment Options Form */}
            {!isPaid && !isExpired && !isCancelled && (
              <form onSubmit={handlePayNow} className="space-y-5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    Select Payment Gateway
                  </label>
                  <div className="grid grid-cols-1 gap-2.5">
                    {/* PayTabs / Card Option */}
                    <button
                      type="button"
                      onClick={() => setSelectedGateway('PayTabs')}
                      className={`flex items-center justify-between rounded-2xl p-4 border text-left transition-all ${
                        selectedGateway === 'PayTabs'
                          ? 'border-tide bg-tide/5 text-marine ring-2 ring-tide/20 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                          <CreditCard className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-marine">Credit or Debit Card</p>
                          <p className="text-xs text-slate-500">Visa, Mastercard, AMEX, Apple Pay via PayTabs</p>
                        </div>
                      </div>
                      <div className="flex items-center">
                        <div className={`h-5 w-5 rounded-full border flex items-center justify-center ${selectedGateway === 'PayTabs' ? 'border-tide bg-tide' : 'border-slate-300'}`}>
                          {selectedGateway === 'PayTabs' && <div className="h-2 w-2 rounded-full bg-white" />}
                        </div>
                      </div>
                    </button>

                    {/* TotalPay Global Option */}
                    {linkData.availableGateways?.includes('TotalPay') && (
                      <button
                        type="button"
                        onClick={() => setSelectedGateway('TotalPay')}
                        className={`flex items-center justify-between rounded-2xl p-4 border text-left transition-all ${
                          selectedGateway === 'TotalPay'
                            ? 'border-indigo-500 bg-indigo-50/40 text-marine ring-2 ring-indigo-500/20 shadow-xs'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 font-extrabold text-xs">
                            <CreditCard className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="font-bold text-sm text-marine">TotalPay Secure Checkout</p>
                            <p className="text-xs text-slate-500">Fast &amp; secure international payment via TotalPay Global</p>
                          </div>
                        </div>
                        <div className="flex items-center">
                          <div className={`h-5 w-5 rounded-full border flex items-center justify-center ${selectedGateway === 'TotalPay' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'}`}>
                            {selectedGateway === 'TotalPay' && <div className="h-2 w-2 rounded-full bg-white" />}
                          </div>
                        </div>
                      </button>
                    )}

                    {/* Tabby Option (Render only if supported / configured) */}
                    {linkData.availableGateways?.includes('Tabby') && (
                      <button
                        type="button"
                        onClick={() => setSelectedGateway('Tabby')}
                        className={`flex items-center justify-between rounded-2xl p-4 border text-left transition-all ${
                          selectedGateway === 'Tabby'
                            ? 'border-emerald-500 bg-emerald-50/40 text-marine ring-2 ring-emerald-500/20 shadow-xs'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 font-extrabold text-xs">
                            tabby
                          </div>
                          <div>
                            <p className="font-bold text-sm text-marine">Tabby — Split into 4 payments</p>
                            <p className="text-xs text-slate-500">No interest, no fees. Pay {formatAED(Number(linkData.amount) / 4)} today</p>
                          </div>
                        </div>
                        <div className="flex items-center">
                          <div className={`h-5 w-5 rounded-full border flex items-center justify-center ${selectedGateway === 'Tabby' ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300'}`}>
                            {selectedGateway === 'Tabby' && <div className="h-2 w-2 rounded-full bg-white" />}
                          </div>
                        </div>
                      </button>
                    )}
                  </div>
                </div>

                {/* Submit Action */}
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-marine hover:bg-marine-light px-6 py-4 text-base font-bold text-white transition shadow-md hover:shadow-lg disabled:opacity-70 cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Connecting to Secure Gateway...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      <span>Proceed to Pay {formatAED(linkData.amount)}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Trust Footer */}
            <div className="border-t border-slate-100 pt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <ShieldCheck className="h-4 w-4" />
                <span>Verified Official Merchant</span>
              </div>
              <div className="flex items-center gap-1">
                <span>Reference:</span>
                <span className="font-mono font-bold text-slate-700">{linkData.token}</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Page Footer */}
      <footer className="mx-auto w-full max-w-2xl text-center py-6 text-xs text-slate-400 space-y-1">
        <p>&copy; {new Date().getFullYear()} Aqua Fishing Academy. All Rights Reserved.</p>
        <p>Licensed marine &amp; fishing academy in Dubai &amp; Fujairah, United Arab Emirates.</p>
      </footer>
    </div>
  );
}

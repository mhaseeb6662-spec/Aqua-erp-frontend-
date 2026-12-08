import { useState, useEffect } from 'react';
import { formatAED } from '../../utils/currency';
import { X, CreditCard, Lock, CheckCircle2, ShieldCheck, DollarSign } from 'lucide-react';
import paymentService from '../../services/paymentService';
import toast from 'react-hot-toast';

export default function OnlineCheckoutModal({ invoice, onClose, onSuccess, customReturnUrl }) {
  const [providers, setProviders] = useState([]);
  const [selectedProvider, setSelectedProvider] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchProviders = async () => {
      try {
        const res = await paymentService.getAvailableProviders();
        const available = res.data?.data || [];
        // Ensure standard gateways are present if empty
        const list = available.length > 0 ? available : ['PayTabs', 'TotalPay', 'Tabby'];
        setProviders(list);
        setSelectedProvider(list[0] || 'PayTabs');
      } catch (err) {
        setProviders(['PayTabs', 'TotalPay', 'Tabby']);
        setSelectedProvider('PayTabs');
      } finally {
        setIsLoading(false);
      }
    };
    fetchProviders();
  }, []);

  const getProviderInfo = (method) => {
    switch (method) {
      case 'TotalPay':
        return {
          title: 'TotalPay Secure Checkout',
          subtitle: 'Instant international card payment via TotalPay Global',
          badge: 'TotalPay',
        };
      case 'PayTabs':
        return {
          title: 'PayTabs Gateway',
          subtitle: 'Visa, Mastercard, AMEX & Apple Pay',
          badge: 'Card',
        };
      case 'Tabby':
        return {
          title: 'Tabby (Split in 4)',
          subtitle: 'Pay in 4 interest-free monthly installments',
          badge: 'Installments',
        };
      default:
        return {
          title: `${method} Secure Checkout`,
          subtitle: `Pay securely using ${method}`,
          badge: method,
        };
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProvider) return toast.error('Please select a provider');
    
    setIsProcessing(true);
    try {
      const res = await paymentService.createCheckoutSession({
        invoiceId: invoice._id,
        providerName: selectedProvider,
        returnUrl: customReturnUrl || window.location.href
      });
      
      const { checkoutUrl } = res.data?.data || {};
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
      } else {
        toast.error('Provider did not return a checkout URL');
        setIsProcessing(false);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Payment processing failed');
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-marine-dark/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-tide">Secure Checkout</span>
            <h2 className="font-display text-lg font-bold text-marine">Invoice {invoice.invoiceNumber}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" disabled={isProcessing}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-slate-50 p-4 border border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">Balance Due Amount</p>
            <p className="font-display text-2xl font-bold text-marine">{formatAED(invoice.balanceDue)}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
            <Lock className="h-3.5 w-3.5" /> 256-Bit Encrypted
          </span>
        </div>

        {isLoading ? (
          <div className="py-8 text-center text-sm text-slate-500 font-semibold">Loading gateways...</div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Select Payment Gateway</label>
              <div className="mt-2 flex flex-col gap-2.5">
                {providers.map((method) => {
                  const info = getProviderInfo(method);
                  const isSelected = selectedProvider === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setSelectedProvider(method)}
                      className={`rounded-xl p-3.5 text-sm font-bold border text-left flex items-center justify-between transition-all ${
                        isSelected
                          ? 'border-tide bg-tide/10 text-marine shadow-xs ring-1 ring-tide'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          isSelected ? 'bg-tide text-white' : 'bg-slate-100 text-slate-600'
                        }`}>
                          <CreditCard className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-marine">{info.title}</p>
                          <p className="text-xs font-normal text-slate-500">{info.subtitle}</p>
                        </div>
                      </div>
                      {isSelected ? (
                        <CheckCircle2 className="h-5 w-5 text-tide" />
                      ) : (
                        <div className="h-4 w-4 rounded-full border border-slate-300" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={isProcessing}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-marine py-3.5 text-sm font-bold text-white shadow-sm hover:bg-marine-light disabled:opacity-70 transition cursor-pointer"
            >
              {isProcessing ? (
                <>Redirecting to {selectedProvider}...</>
              ) : (
                <>
                  <Lock className="h-4 w-4" /> Pay {formatAED(invoice.balanceDue)} with {selectedProvider}
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

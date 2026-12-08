import { Link, useLocation } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTransactionModal } from '../../context/TransactionModalContext';

const PERMISSION_MAP = {
  invoice: ['finance:invoices:view'],
  payment: ['finance:payments:view'],
  refund: ['finance:refunds:manage', 'finance:payments:view'],
};

const NON_LINKABLE_VALUES = new Set(['', 'direct', 'manual refund', 'n/a', 'null', 'undefined', '—', '-']);

/**
 * Safe addition-only clickable transaction reference component.
 * Opens the Detailed Transaction Popup in-place when inside TransactionModalProvider,
 * falling back to route navigation if rendered standalone.
 */
export default function TransactionReferenceLink({
  type = 'auto',
  value,
  targetId = null,
  className = '',
  fallbackText = '—',
}) {
  const location = useLocation();
  const { hasPermission } = useAuth();
  const modalCtx = useTransactionModal();

  const display = value ? String(value).trim() : '';
  const lower = display.toLowerCase();
  if (!display || NON_LINKABLE_VALUES.has(lower)) {
    return <span className="text-slate-500">{display || fallbackText}</span>;
  }

  const requiredPerms = PERMISSION_MAP[type];
  const isPermitted =
    !requiredPerms || requiredPerms.some((perm) => hasPermission(perm));

  const lookupRef = targetId || display;
  const to = `/finance/transactions/${encodeURIComponent(type)}/${encodeURIComponent(lookupRef)}`;

  if (!isPermitted) {
    return <span className={`font-mono ${className}`}>{display}</span>;
  }

  if (modalCtx?.openTransactionModal) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          modalCtx.openTransactionModal(type, lookupRef, display);
        }}
        title={`Open ${type} transaction details popup (${display})`}
        className={`group inline-flex items-center gap-1 font-mono font-semibold text-tide hover:text-tide-dark hover:underline decoration-tide/60 underline-offset-2 transition-colors cursor-pointer ${className}`}
      >
        <span>{display}</span>
        <ExternalLink className="h-3 w-3 opacity-60 group-hover:opacity-100 shrink-0 transition-opacity" />
      </button>
    );
  }

  return (
    <Link
      to={to}
      state={{ from: `${location.pathname}${location.search}`, label: display }}
      title={`View ${type} transaction details (${display})`}
      className={`group inline-flex items-center gap-1 font-mono font-semibold text-tide hover:text-tide-dark hover:underline decoration-tide/60 underline-offset-2 transition-colors ${className}`}
    >
      <span>{display}</span>
      <ExternalLink className="h-3 w-3 opacity-60 group-hover:opacity-100 shrink-0 transition-opacity" />
    </Link>
  );
}

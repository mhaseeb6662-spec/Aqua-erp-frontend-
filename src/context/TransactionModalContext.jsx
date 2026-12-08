import { createContext, useCallback, useContext, useState } from 'react';
import TransactionDetailModal from '../components/finance/TransactionDetailModal';

const TransactionModalContext = createContext(null);

export function TransactionModalProvider({ children }) {
  const [historyStack, setHistoryStack] = useState([]);

  const activeTarget = historyStack.length > 0 ? historyStack[historyStack.length - 1] : null;

  const openTransactionModal = useCallback((type = 'auto', ref = '', displayLabel = '') => {
    if (!ref) return;
    setHistoryStack([{ type, ref: String(ref), label: displayLabel || String(ref) }]);
  }, []);

  const navigateInsideModal = useCallback((type = 'auto', ref = '', displayLabel = '') => {
    if (!ref) return;
    setHistoryStack((prev) => [
      ...prev,
      { type, ref: String(ref), label: displayLabel || String(ref) },
    ]);
  }, []);

  const goBackInsideModal = useCallback(() => {
    setHistoryStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : []));
  }, []);

  const closeTransactionModal = useCallback(() => {
    setHistoryStack([]);
  }, []);

  return (
    <TransactionModalContext.Provider
      value={{
        openTransactionModal,
        navigateInsideModal,
        closeTransactionModal,
        isOpen: Boolean(activeTarget),
      }}
    >
      {children}
      {activeTarget && (
        <TransactionDetailModal
          type={activeTarget.type}
          referenceKey={activeTarget.ref}
          displayLabel={activeTarget.label}
          canGoBack={historyStack.length > 1}
          onGoBack={goBackInsideModal}
          onNavigateReference={navigateInsideModal}
          onClose={closeTransactionModal}
        />
      )}
    </TransactionModalContext.Provider>
  );
}

export function useTransactionModal() {
  return useContext(TransactionModalContext);
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ToastContext } from './toastContext';
import type { ToastOptions } from './toastContext';
import { CloseIcon } from './icons';

const DEFAULT_DURATION_MS = 5000;

interface ActiveToast extends ToastOptions {
  id: number;
}

// One toast at a time; a new one replaces the current one. Errors stay
// until dismissed unless a duration is given, so they can't be missed.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ActiveToast | null>(null);

  const showToast = useCallback((options: ToastOptions) => {
    setToast({ ...options, id: Date.now() + Math.random() });
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.duration !== undefined ? toast.duration : toast.tone === 'error' ? null : DEFAULT_DURATION_MS;
    if (duration === null) return;
    const timer = setTimeout(() => setToast((current) => (current?.id === toast.id ? null : current)), duration);
    return () => clearTimeout(timer);
  }, [toast]);

  const api = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);
  const tone = toast?.tone ?? 'info';

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region" aria-live={tone === 'error' ? 'assertive' : 'polite'}>
        {toast && (
          <div key={toast.id} className={`toast toast-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
            <p className="toast-message">{toast.message}</p>
            {toast.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  setToast(null);
                  toast.action?.onClick();
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button type="button" className="icon-button toast-close" onClick={dismissToast} aria-label="Dismiss">
              <CloseIcon width={16} height={16} />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

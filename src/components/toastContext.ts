import { createContext, useContext } from 'react';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  /** A button in the toast, e.g. "Sync now". Tapping it also dismisses the toast. */
  action?: { label: string; onClick: () => void };
  /** Milliseconds before it hides by itself; null keeps it until dismissed. */
  duration?: number | null;
}

export interface ToastApi {
  showToast: (options: ToastOptions) => void;
  dismissToast: () => void;
}

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used inside ToastProvider.');
  return value;
}

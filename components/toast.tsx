import { toast as sonnerToast } from 'sonner';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastOptions {
  type: ToastType;
  title?: string;
  description: string;
  duration?: number;
}

export function toast({ type, title, description, duration }: ToastOptions) {
  const durationMs = duration || 3000;

  switch (type) {
    case 'success':
      return sonnerToast.success(description, {
        duration: durationMs,
      });
    case 'error':
      return sonnerToast.error(description, {
        duration: durationMs,
      });
    case 'info':
      return sonnerToast.info(description, {
        duration: durationMs,
      });
    case 'warning':
      return sonnerToast.warning(description, {
        duration: durationMs,
      });
  }
}


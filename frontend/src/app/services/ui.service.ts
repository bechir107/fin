import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class UiService {
  readonly toasts = signal<Toast[]>([]);
  readonly confirmState = signal<ConfirmState | null>(null);
  private seq = 0;

  /** Affiche une notification (remplace alert). */
  toast(message: string, type: ToastType = 'info', duration = 4000) {
    const id = ++this.seq;
    this.toasts.update(list => [...list, { id, message, type }]);
    if (duration > 0) setTimeout(() => this.dismiss(id), duration);
  }
  success(message: string) { this.toast(message, 'success'); }
  error(message: string) { this.toast(message, 'error', 5000); }
  info(message: string) { this.toast(message, 'info'); }
  warning(message: string) { this.toast(message, 'warning'); }

  dismiss(id: number) {
    this.toasts.update(list => list.filter(t => t.id !== id));
  }

  /** Ouvre une boîte de confirmation thématisée (remplace confirm). */
  confirm(opts: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>(resolve => {
      this.confirmState.set({ ...opts, resolve });
    });
  }

  acceptConfirm() { this.settle(true); }
  cancelConfirm() { this.settle(false); }

  private settle(result: boolean) {
    const s = this.confirmState();
    if (!s) return;
    this.confirmState.set(null);
    s.resolve(result);
  }
}

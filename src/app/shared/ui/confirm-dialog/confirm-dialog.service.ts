import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'warning' | 'danger';
}

interface ActiveConfirm extends ConfirmOptions {
  resolve: (accepted: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  readonly state = signal<ActiveConfirm | null>(null);

  confirm(options: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.state.set({
        confirmLabel: 'Ya, Lanjutkan',
        cancelLabel: 'Batal',
        variant: 'primary',
        ...options,
        resolve,
      });
    });
  }

  respond(accepted: boolean): void {
    const current = this.state();
    if (!current) return;
    this.state.set(null);
    current.resolve(accepted);
  }
}

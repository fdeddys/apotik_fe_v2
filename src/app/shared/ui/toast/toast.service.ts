import { Injectable, signal } from '@angular/core';

export type ToastSeverity = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: number;
  severity: ToastSeverity;
  summary: string;
  detail?: string;
  durationMs: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly messages = signal<ToastMessage[]>([]);

  show(
    severity: ToastSeverity,
    summary: string,
    detail?: string,
    durationMs = 3500
  ): void {
    const id = this.nextId++;
    this.messages.update((list) => [...list, { id, severity, summary, detail, durationMs }]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(summary: string, detail?: string): void {
    this.show('success', summary, detail);
  }

  info(summary: string, detail?: string): void {
    this.show('info', summary, detail);
  }

  warning(summary: string, detail?: string): void {
    this.show('warning', summary, detail, 4500);
  }

  error(summary: string, detail?: string): void {
    this.show('error', summary, detail, 5500);
  }

  dismiss(id: number): void {
    this.messages.update((list) => list.filter((m) => m.id !== id));
  }
}

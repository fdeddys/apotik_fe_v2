import { Component, HostListener, inject } from '@angular/core';
import { LucideAlertTriangle, LucideX } from '@lucide/angular';
import { ConfirmDialogService } from './confirm-dialog.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [LucideAlertTriangle, LucideX],
  template: `
    @if (confirmService.state(); as cfg) {
      <div
        class="fixed inset-0 z-[9990] flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-4"
        (click)="confirmService.respond(false)"
      >
        <div
          class="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div class="flex items-center gap-2.5">
              <span
                class="w-8 h-8 rounded-lg flex items-center justify-center"
                [class.bg-amber-50]="cfg.variant === 'warning'"
                [class.text-amber-600]="cfg.variant === 'warning'"
                [class.bg-rose-50]="cfg.variant === 'danger'"
                [class.text-rose-600]="cfg.variant === 'danger'"
                [class.bg-emerald-50]="cfg.variant === 'primary'"
                [class.text-emerald-600]="cfg.variant === 'primary'"
              >
                <svg lucideAlertTriangle [size]="18"></svg>
              </span>
              <h3 class="text-sm font-bold text-slate-800">{{ cfg.title }}</h3>
            </div>
            <button
              type="button"
              (click)="confirmService.respond(false)"
              class="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
            >
              <svg lucideX [size]="16"></svg>
            </button>
          </div>

          <div class="px-5 py-4 text-xs leading-relaxed text-slate-600">
            {{ cfg.message }}
          </div>

          <div class="flex justify-end gap-2 px-5 py-3.5 bg-slate-50 border-t border-slate-100">
            <button
              type="button"
              (click)="confirmService.respond(false)"
              class="btn-secondary-outline"
            >
              {{ cfg.cancelLabel }}
            </button>
            <button
              type="button"
              (click)="confirmService.respond(true)"
              class="px-4 py-2 rounded-xl text-xs font-semibold text-white transition cursor-pointer"
              [class.bg-rose-600]="cfg.variant === 'danger'"
              [class.hover:bg-rose-700]="cfg.variant === 'danger'"
              [class.bg-amber-500]="cfg.variant === 'warning'"
              [class.hover:bg-amber-600]="cfg.variant === 'warning'"
              [class.btn-brand-gradient]="cfg.variant === 'primary'"
            >
              {{ cfg.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  readonly confirmService = inject(ConfirmDialogService);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirmService.state()) {
      this.confirmService.respond(false);
    }
  }
}

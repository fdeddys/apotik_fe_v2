import { Component, inject } from '@angular/core';
import {
  LucideAlertTriangle,
  LucideCheckCircle2,
  LucideInfo,
  LucideX,
  LucideXCircle,
} from '@lucide/angular';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [
    LucideCheckCircle2,
    LucideInfo,
    LucideAlertTriangle,
    LucideXCircle,
    LucideX,
  ],
  template: `
    <div class="fixed top-4 right-4 z-[9999] flex flex-col gap-2.5 w-80 max-w-[calc(100vw-2rem)] pointer-events-none">
      @for (msg of toastService.messages(); track msg.id) {
        <div
          class="pointer-events-auto flex items-start gap-3 rounded-xl bg-white p-3.5 shadow-lg border transition-all"
          [class.border-emerald-200]="msg.severity === 'success'"
          [class.border-sky-200]="msg.severity === 'info'"
          [class.border-amber-200]="msg.severity === 'warning'"
          [class.border-rose-200]="msg.severity === 'error'"
        >
          @switch (msg.severity) {
            @case ('success') {
              <svg lucideCheckCircle2 [size]="19" class="text-emerald-600 shrink-0 mt-0.5"></svg>
            }
            @case ('info') {
              <svg lucideInfo [size]="19" class="text-sky-600 shrink-0 mt-0.5"></svg>
            }
            @case ('warning') {
              <svg lucideAlertTriangle [size]="19" class="text-amber-500 shrink-0 mt-0.5"></svg>
            }
            @case ('error') {
              <svg lucideXCircle [size]="19" class="text-rose-600 shrink-0 mt-0.5"></svg>
            }
          }

          <div class="flex-1 min-w-0">
            <div class="text-xs font-bold text-slate-800">{{ msg.summary }}</div>
            @if (msg.detail) {
              <div class="text-xs text-slate-500 mt-0.5 leading-relaxed">{{ msg.detail }}</div>
            }
          </div>

          <button
            type="button"
            (click)="toastService.dismiss(msg.id)"
            class="text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <svg lucideX [size]="15"></svg>
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
}

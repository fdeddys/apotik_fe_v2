import { Component, computed, input } from '@angular/core';

export type BadgeMode = 'active' | 'document';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide"
      [class]="badgeClasses()"
    >
      {{ resolvedLabel() }}
    </span>
  `,
})
export class AppStatusBadgeComponent {
  readonly status = input<number | string | null | undefined>(0);
  readonly mode = input<BadgeMode>('document');
  readonly customLabel = input<string>('');

  readonly resolvedLabel = computed(() => {
    if (this.customLabel()) return this.customLabel();
    const val = Number(this.status());

    if (this.mode() === 'active') {
      return val === 1 ? 'ACTIVE' : 'INACTIVE';
    }

    switch (val) {
      case 0:
      case 1:
      case 10:
        return 'OUTSTANDING';
      case 20:
        return 'SUBMIT / APPROVED';
      case 30:
        return 'CANCEL';
      case 40:
        return 'INVOICE / RECEIVING';
      case 50:
        return 'PAID';
      case 60:
        return 'PAYMENT CANCEL';
      default:
        return `STATUS ${val}`;
    }
  });

  readonly badgeClasses = computed(() => {
    const val = Number(this.status());

    if (this.mode() === 'active') {
      return val === 1
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        : 'bg-rose-50 text-rose-600 border border-rose-200';
    }

    switch (val) {
      case 0:
      case 1:
      case 10:
        return 'bg-amber-50 text-amber-700 border border-amber-200';
      case 20:
        return 'bg-sky-50 text-sky-700 border border-sky-200';
      case 30:
      case 60:
        return 'bg-rose-50 text-rose-700 border border-rose-200';
      case 40:
        return 'bg-indigo-50 text-indigo-700 border border-indigo-200';
      case 50:
        return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-600 border border-slate-200';
    }
  });
}

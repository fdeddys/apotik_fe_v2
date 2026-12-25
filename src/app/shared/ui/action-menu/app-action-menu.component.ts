import { Component, input, signal } from '@angular/core';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { LucideChevronDown } from '@lucide/angular';

export interface RowActionItem {
  label: string;
  danger?: boolean;
  dividerBefore?: boolean;
  disabled?: boolean;
  action: () => void;
}

@Component({
  selector: 'app-action-menu',
  standalone: true,
  imports: [OverlayModule, LucideChevronDown],
  template: `
    <button
      type="button"
      cdkOverlayOrigin
      #trigger="cdkOverlayOrigin"
      (click)="toggle()"
      class="btn-action-pill"
    >
      <span>{{ label() }}</span>
      <svg lucideChevronDown [size]="13"></svg>
    </button>

    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="trigger"
      [cdkConnectedOverlayOpen]="open()"
      [cdkConnectedOverlayPositions]="positions"
      [cdkConnectedOverlayHasBackdrop]="true"
      cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
      (backdropClick)="close()"
      (detach)="close()"
    >
      <div class="min-w-44 rounded-xl bg-white shadow-xl border border-slate-200/90 py-1.5 z-50">
        @for (item of items(); track item.label) {
          @if (item.dividerBefore) {
            <div class="my-1 border-t border-slate-100"></div>
          }
          <button
            type="button"
            [disabled]="item.disabled"
            (click)="select(item)"
            class="w-full text-left px-3.5 py-2 text-xs font-medium transition flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            [class.text-rose-600]="item.danger"
            [class.hover:bg-rose-50]="item.danger"
            [class.text-slate-700]="!item.danger"
            [class.hover:bg-slate-50]="!item.danger"
          >
            <span>{{ item.label }}</span>
          </button>
        }
      </div>
    </ng-template>
  `,
})
export class AppActionMenuComponent {
  readonly label = input<string>('Action');
  readonly items = input.required<RowActionItem[]>();
  readonly open = signal(false);

  readonly positions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 6 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -6 },
  ];

  toggle(): void {
    this.open.update((v) => !v);
  }

  close(): void {
    this.open.set(false);
  }

  select(item: RowActionItem): void {
    if (item.disabled) return;
    this.close();
    item.action();
  }
}

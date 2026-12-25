import { Component, HostListener, input, output } from '@angular/core';
import { LucideX } from '@lucide/angular';

@Component({
  selector: 'app-dialog',
  standalone: true,
  imports: [LucideX],
  template: `
    @if (visible()) {
      <div
        class="fixed inset-0 z-[9000] flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-4"
        (click)="close()"
      >
        <div
          class="w-full rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
          [style.max-width]="maxWidth()"
          (click)="$event.stopPropagation()"
        >
          <!-- Header -->
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
            <div>
              <h3 class="text-sm font-bold text-slate-800">{{ title() }}</h3>
              @if (subtitle()) {
                <p class="text-[11.5px] text-slate-400 mt-0.5">{{ subtitle() }}</p>
              }
            </div>
            <button
              type="button"
              (click)="close()"
              class="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              aria-label="Tutup dialog"
            >
              <svg lucideX [size]="17"></svg>
            </button>
          </div>

          <!-- Body -->
          <div class="px-6 py-5 overflow-y-auto flex-1">
            <ng-content />
          </div>

          <!-- Optional Footer -->
          <div class="px-6 py-3.5 bg-slate-50 border-t border-slate-100 shrink-0 empty:hidden">
            <ng-content select="[dialogFooter]" />
          </div>
        </div>
      </div>
    }
  `,
})
export class AppDialogComponent {
  readonly visible = input<boolean>(false);
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly maxWidth = input<string>('36rem');
  readonly visibleChange = output<boolean>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.visible()) {
      this.close();
    }
  }

  close(): void {
    this.visibleChange.emit(false);
  }
}

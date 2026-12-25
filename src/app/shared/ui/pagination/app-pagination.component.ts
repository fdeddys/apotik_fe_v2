import { Component, computed, input, output } from '@angular/core';
import {
  LucideChevronLeft,
  LucideChevronRight,
  LucideChevronsLeft,
  LucideChevronsRight,
} from '@lucide/angular';

@Component({
  selector: 'app-pagination',
  standalone: true,
  imports: [
    LucideChevronLeft,
    LucideChevronRight,
    LucideChevronsLeft,
    LucideChevronsRight,
  ],
  template: `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 text-xs text-slate-500">
      <div>
        Menampilkan
        <span class="font-semibold text-slate-700">{{ startItem() }}</span>
        –
        <span class="font-semibold text-slate-700">{{ endItem() }}</span>
        dari
        <span class="font-semibold text-slate-700">{{ totalItems() }}</span>
        data
      </div>

      <div class="flex items-center gap-1">
        <button
          type="button"
          [disabled]="page() <= 1"
          (click)="goTo(1)"
          class="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          aria-label="Halaman pertama"
        >
          <svg lucideChevronsLeft [size]="14"></svg>
        </button>

        <button
          type="button"
          [disabled]="page() <= 1"
          (click)="goTo(page() - 1)"
          class="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          aria-label="Halaman sebelumnya"
        >
          <svg lucideChevronLeft [size]="14"></svg>
        </button>

        @for (p of visiblePages(); track p) {
          <button
            type="button"
            (click)="goTo(p)"
            class="min-w-8 h-8 px-2 rounded-lg text-xs font-semibold transition cursor-pointer"
            [class.text-white]="p === page()"
            [class.border]="p !== page()"
            [class.border-slate-200]="p !== page()"
            [class.bg-white]="p !== page()"
            [class.text-slate-700]="p !== page()"
            [class.hover:bg-slate-50]="p !== page()"
            [style.background-color]="p === page() ? 'var(--brand-primary)' : null"
          >
            {{ p }}
          </button>
        }

        <button
          type="button"
          [disabled]="page() >= totalPages()"
          (click)="goTo(page() + 1)"
          class="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          aria-label="Halaman berikutnya"
        >
          <svg lucideChevronRight [size]="14"></svg>
        </button>

        <button
          type="button"
          [disabled]="page() >= totalPages()"
          (click)="goTo(totalPages())"
          class="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          aria-label="Halaman terakhir"
        >
          <svg lucideChevronsRight [size]="14"></svg>
        </button>
      </div>
    </div>
  `,
})
export class AppPaginationComponent {
  readonly page = input<number>(1);
  readonly pageSize = input<number>(10);
  readonly totalItems = input<number>(0);
  readonly pageChange = output<number>();

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalItems() / Math.max(1, this.pageSize())))
  );

  readonly startItem = computed(() =>
    this.totalItems() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1
  );

  readonly endItem = computed(() =>
    Math.min(this.totalItems(), this.page() * this.pageSize())
  );

  readonly visiblePages = computed(() => {
    const total = this.totalPages();
    const current = this.page();
    const maxButtons = 5;
    let start = Math.max(1, current - Math.floor(maxButtons / 2));
    const end = Math.min(total, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);

    const pages: number[] = [];
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  });

  goTo(targetPage: number): void {
    const clamped = Math.min(Math.max(1, targetPage), this.totalPages());
    if (clamped !== this.page()) {
      this.pageChange.emit(clamped);
    }
  }
}

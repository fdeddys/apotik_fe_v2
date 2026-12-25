import {
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { LucideLoader2, LucideSearch, LucideX } from '@lucide/angular';
import { AppConfigService } from '../../../core/config/app-config.service';
import { Product } from '../../../features/master/product/product.model';
import { ProductService } from '../../../features/master/product/product.service';

@Component({
  selector: 'app-product-autocomplete',
  standalone: true,
  imports: [DecimalPipe, OverlayModule, LucideSearch, LucideX, LucideLoader2],
  template: `
    <div class="relative w-full" cdkOverlayOrigin #origin="cdkOverlayOrigin">
      <svg
        lucideSearch
        [size]="15"
        class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
      ></svg>

      <input
        #searchInput
        type="text"
        [value]="inputText()"
        [disabled]="disabled()"
        [placeholder]="placeholder()"
        (input)="onInput($event)"
        (focus)="onFocus()"
        (keydown)="onKeydown($event)"
        autocomplete="off"
        class="app-input !pl-9 !pr-8 !h-9 text-xs"
      />

      @if (searching()) {
        <svg
          lucideLoader2
          [size]="14"
          class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 animate-spin"
        ></svg>
      } @else if (inputText() && !disabled()) {
        <button
          type="button"
          (click)="clear()"
          class="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
          aria-label="Hapus pilihan produk"
        >
          <svg lucideX [size]="14"></svg>
        </button>
      }
    </div>

    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin"
      [cdkConnectedOverlayOpen]="dropdownOpen()"
      [cdkConnectedOverlayPositions]="positions"
      [cdkConnectedOverlayMinWidth]="overlayMinWidth()"
      [cdkConnectedOverlayHasBackdrop]="true"
      cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
      (backdropClick)="dropdownOpen.set(false)"
      (detach)="dropdownOpen.set(false)"
    >
      <div class="max-h-72 overflow-y-auto rounded-xl bg-white shadow-2xl border border-slate-200 py-1 z-50">
        @if (searching()) {
          <div class="px-4 py-3 text-xs text-slate-400">Mencari produk...</div>
        } @else {
          @for (prod of results(); track prod.id; let idx = $index) {
            <button
              type="button"
              (click)="selectProduct(prod)"
              (mouseenter)="activeIndex.set(idx)"
              class="w-full text-left px-3.5 py-2 transition flex items-center justify-between gap-3 cursor-pointer"
              [class.bg-slate-100]="activeIndex() === idx"
            >
              <div class="min-w-0">
                <div class="text-xs font-semibold text-slate-800 truncate">{{ prod.name }}</div>
                <div class="text-[11px] text-slate-400 truncate">
                  <span class="font-mono">{{ prod.code }}</span>
                  @if (prod.smallUom?.name) {
                    · {{ prod.smallUom?.name }}
                  }
                  @if (prod.composition) {
                    · {{ prod.composition }}
                  }
                </div>
              </div>

              <div class="shrink-0 text-right">
                @if (mode() === 'warehouse') {
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold"
                    [class.bg-emerald-50]="(prod.qtyOnHand ?? 0) > 0"
                    [class.text-emerald-700]="(prod.qtyOnHand ?? 0) > 0"
                    [class.bg-rose-50]="(prod.qtyOnHand ?? 0) <= 0"
                    [class.text-rose-600]="(prod.qtyOnHand ?? 0) <= 0"
                  >
                    Stok: {{ prod.qtyOnHand ?? 0 }}
                  </span>
                } @else {
                  <span class="text-[11px] font-semibold text-slate-600">
                    HPP {{ prod.hpp | number: '1.0-0' }}
                  </span>
                }
              </div>
            </button>
          } @empty {
            <div class="px-4 py-3 text-xs text-slate-400">
              {{ inputText().trim().length < minChars() ? 'Ketik minimal ' + minChars() + ' karakter...' : 'Produk tidak ditemukan.' }}
            </div>
          }
        }
      </div>
    </ng-template>
  `,
})
export class AppProductAutocompleteComponent {
  private readonly productService = inject(ProductService);
  private readonly appConfig = inject(AppConfigService);
  private readonly destroyRef = inject(DestroyRef);

  readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly mode = input<'catalog' | 'warehouse'>('catalog');
  readonly warehouseId = input<number>(0);
  readonly tipePo = input<string | undefined>(undefined);
  readonly placeholder = input<string>('Cari nama obat / produk...');
  readonly disabled = input<boolean>(false);
  readonly minChars = input<number>(2);

  readonly productSelected = output<Product | null>();

  readonly inputText = signal('');
  readonly selected = signal<Product | null>(null);
  readonly results = signal<Product[]>([]);
  readonly searching = signal(false);
  readonly dropdownOpen = signal(false);
  readonly activeIndex = signal(0);
  readonly overlayMinWidth = signal(340);

  readonly positions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 6 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -6 },
  ];

  private readonly searchTerms$ = new Subject<string>();

  constructor() {
    this.searchTerms$
      .pipe(
        debounceTime(280),
        distinctUntilChanged(),
        switchMap((term) => {
          const trimmed = term.trim();
          if (trimmed.length < this.minChars()) {
            this.searching.set(false);
            return of<Product[]>([]);
          }

          this.searching.set(true);
          const limit = this.appConfig.maxSearchProduct();
          const req$ =
            this.mode() === 'warehouse'
              ? this.productService.searchWithWarehouse(trimmed, this.warehouseId(), limit)
              : this.productService.filter(
                  { name: trimmed, code: '', tipePo: this.tipePo() },
                  1,
                  limit,
                  false
                );

          return req$.pipe(
            tap(() => this.searching.set(false)),
            switchMap((res) => of(res?.contents ?? [])),
            catchError(() => {
              this.searching.set(false);
              return of<Product[]>([]);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((rows) => {
        this.results.set(rows);
        this.activeIndex.set(0);
        if (this.inputText().trim().length >= this.minChars()) {
          this.dropdownOpen.set(true);
        }
      });
  }

  onInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.inputText.set(val);

    // Clear selected product immediately if user edits text (prevents stale product bugs!)
    if (this.selected() && val !== this.selected()!.name) {
      this.selected.set(null);
      this.productSelected.emit(null);
    }

    const el = this.searchInput()?.nativeElement;
    if (el) {
      this.overlayMinWidth.set(Math.max(340, el.offsetWidth));
    }

    if (val.trim().length >= this.minChars()) {
      this.dropdownOpen.set(true);
      this.searchTerms$.next(val);
    } else {
      this.results.set([]);
      this.dropdownOpen.set(false);
    }
  }

  onFocus(): void {
    const el = this.searchInput()?.nativeElement;
    if (el) {
      this.overlayMinWidth.set(Math.max(340, el.offsetWidth));
    }
    if (this.results().length > 0 && !this.selected()) {
      this.dropdownOpen.set(true);
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (!this.dropdownOpen()) return;
    const list = this.results();
    if (!list.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeIndex.update((i) => (i + 1) % list.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeIndex.update((i) => (i - 1 + list.length) % list.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const chosen = list[this.activeIndex()];
      if (chosen) this.selectProduct(chosen);
    } else if (event.key === 'Escape') {
      this.dropdownOpen.set(false);
    }
  }

  selectProduct(prod: Product): void {
    this.selected.set(prod);
    this.inputText.set(prod.name);
    this.dropdownOpen.set(false);
    this.productSelected.emit(prod);
  }

  clear(focusInput = false): void {
    this.selected.set(null);
    this.inputText.set('');
    this.results.set([]);
    this.dropdownOpen.set(false);
    this.productSelected.emit(null);
    if (focusInput) {
      setTimeout(() => this.searchInput()?.nativeElement.focus(), 0);
    }
  }

  focus(): void {
    this.searchInput()?.nativeElement.focus();
  }
}

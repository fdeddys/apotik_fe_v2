import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { LucideGrid, LucideRotateCcw, LucideSearch } from '@lucide/angular';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import {
  PriceDetail,
  ProductMatrixRow,
  PurchasePriceHistoryService,
  SupplierHeader,
} from './purchase-price-history.service';

const MATRIX_PAGE_SIZE_KEY = 'apotik_v2_price_matrix_size';

interface EnrichedMatrixRow extends ProductMatrixRow {
  lowestNetPrice: number | null;
  pricedSupplierCount: number;
}

interface HoveredPriceState {
  productName: string;
  supplierName: string;
  detail: PriceDetail;
  isLowest: boolean;
  x: number;
  y: number;
  placement: 'top' | 'bottom';
}

@Component({
  selector: 'app-purchase-price-history',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppPaginationComponent,
    LucideGrid,
    LucideSearch,
    LucideRotateCcw,
  ],
  templateUrl: './purchase-price-history.component.html',
  styles: `
    .matrix-th {
      position: sticky;
      top: 0;
      z-index: 20;
      background-color: var(--surface-table-header);
    }
    .matrix-sticky-col-1 { position: sticky; left: 0; z-index: 10; background: #fff; }
    .matrix-sticky-col-2 { position: sticky; left: 48px; z-index: 10; background: #fff; }
    .matrix-sticky-col-3 { position: sticky; left: 152px; z-index: 10; background: #fff; }
    .matrix-th.matrix-sticky-col-1,
    .matrix-th.matrix-sticky-col-2,
    .matrix-th.matrix-sticky-col-3 {
      z-index: 30;
      background-color: var(--surface-table-header);
    }
    .col-resizer {
      position: absolute;
      top: 0;
      right: 0;
      width: 5px;
      height: 100%;
      cursor: col-resize;
      user-select: none;
    }
    .col-resizer:hover {
      background-color: var(--brand-primary);
      opacity: 0.45;
    }
  `,
})
export class PurchasePriceHistoryComponent implements OnInit {
  private readonly service = inject(PurchasePriceHistoryService);
  private readonly destroyRef = inject(DestroyRef);

  readonly suppliers = signal<SupplierHeader[]>([]);
  readonly rows = signal<EnrichedMatrixRow[]>([]);
  readonly loading = signal(false);

  readonly searchProduct = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(this.loadSavedPageSize());
  readonly totalItems = signal(0);
  readonly hoveredPrice = signal<HoveredPriceState | null>(null);

  private activeMoveListener: ((e: MouseEvent) => void) | null = null;
  private activeUpListener: (() => void) | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.cleanupResizeListeners());
  }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.service
      .getMatrix(this.searchProduct().trim(), this.page(), this.pageSize())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          const visibleSuppliers = res?.suppliers ?? [];
          const visibleIds = new Set(visibleSuppliers.map((s) => s.id));
          this.suppliers.set(visibleSuppliers);
          this.rows.set((res?.products ?? []).map((p) => this.enrichRow(p, visibleIds)));
          this.totalItems.set(res?.totalRow ?? 0);
        },
        error: () => {
          this.rows.set([]);
        },
      });
  }

  onSearch(): void {
    this.page.set(1);
    this.loadData();
  }

  onReset(): void {
    this.searchProduct.set('');
    this.page.set(1);
    this.loadData();
  }

  onPageChange(p: number): void {
    this.page.set(p);
    this.loadData();
  }

  applyPageSize(): void {
    const clamped = Math.min(200, Math.max(5, Math.round(Number(this.pageSize()) || 25)));
    if (clamped !== this.pageSize()) {
      this.pageSize.set(clamped);
    }
    try {
      localStorage.setItem(MATRIX_PAGE_SIZE_KEY, String(clamped));
    } catch {
      // ignore
    }
    this.page.set(1);
    this.loadData();
  }

  onMouseDownResize(event: MouseEvent): void {
    event.preventDefault();
    const resizer = event.target as HTMLElement;
    const th = resizer.parentElement as HTMLElement | null;
    if (!th) return;

    const startX = event.pageX;
    const startWidth = th.offsetWidth;

    this.cleanupResizeListeners();

    this.activeMoveListener = (moveEvent: MouseEvent) => {
      const nextWidth = Math.max(48, startWidth + (moveEvent.pageX - startX));
      th.style.width = `${nextWidth}px`;
      th.style.minWidth = `${nextWidth}px`;
    };

    this.activeUpListener = () => {
      this.cleanupResizeListeners();
    };

    window.addEventListener('mousemove', this.activeMoveListener);
    window.addEventListener('mouseup', this.activeUpListener);
  }

  private cleanupResizeListeners(): void {
    if (this.activeMoveListener) {
      window.removeEventListener('mousemove', this.activeMoveListener);
      this.activeMoveListener = null;
    }
    if (this.activeUpListener) {
      window.removeEventListener('mouseup', this.activeUpListener);
      this.activeUpListener = null;
    }
  }

  showPricePopover(
    event: MouseEvent,
    row: EnrichedMatrixRow,
    supp: SupplierHeader,
    detail: PriceDetail
  ): void {
    const target = event.currentTarget as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const popoverWidth = 260;
    const margin = 12;

    // Clamp horizontal center so popover never overflows viewport
    let centerX = rect.left + rect.width / 2;
    centerX = Math.max(popoverWidth / 2 + margin, Math.min(window.innerWidth - popoverWidth / 2 - margin, centerX));

    // Place above cell unless too close to top of viewport
    const showBelow = rect.top < 210;
    this.hoveredPrice.set({
      productName: row.productName,
      supplierName: supp.name,
      detail,
      isLowest: this.isLowestPrice(row, detail),
      x: centerX,
      y: showBelow ? rect.bottom + 8 : rect.top - 8,
      placement: showBelow ? 'bottom' : 'top',
    });
  }

  isLowestPrice(row: EnrichedMatrixRow, detail: PriceDetail | undefined): boolean {
    if (!detail || detail.netPrice <= 0 || row.pricedSupplierCount < 2 || row.lowestNetPrice === null) {
      return false;
    }
    return Math.round(detail.netPrice) === Math.round(row.lowestNetPrice);
  }

  hidePricePopover(): void {
    if (this.hoveredPrice()) {
      this.hoveredPrice.set(null);
    }
  }

  private enrichRow(row: ProductMatrixRow, visibleSupplierIds: Set<number>): EnrichedMatrixRow {
    let lowestNetPrice: number | null = null;
    let pricedSupplierCount = 0;

    const prices = row.prices ?? {};
    for (const suppId of visibleSupplierIds) {
      const detail = prices[suppId];
      if (detail && detail.netPrice > 0) {
        pricedSupplierCount++;
        if (lowestNetPrice === null || detail.netPrice < lowestNetPrice) {
          lowestNetPrice = detail.netPrice;
        }
      }
    }

    return {
      ...row,
      lowestNetPrice,
      pricedSupplierCount,
    };
  }

  private loadSavedPageSize(): number {
    try {
      const val = Number(localStorage.getItem(MATRIX_PAGE_SIZE_KEY));
      if (!isNaN(val) && val >= 5 && val <= 200) return val;
    } catch {
      // ignore
    }
    return 25;
  }
}

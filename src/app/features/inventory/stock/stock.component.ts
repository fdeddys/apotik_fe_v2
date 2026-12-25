import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  LucideBoxes,
  LucideHistory,
  LucidePackageSearch,
  LucideRefreshCw,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppProductAutocompleteComponent } from '../../../shared/ui/product-autocomplete/app-product-autocomplete.component';
import { Product } from '../../master/product/product.model';
import { StockItem, StockService } from './stock.service';

@Component({
  selector: 'app-stock',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    AppPaginationComponent,
    AppProductAutocompleteComponent,
    LucideBoxes,
    LucideHistory,
    LucidePackageSearch,
    LucideRefreshCw,
  ],
  template: `
    <div class="space-y-6">
      <!-- Search Product Card -->
      <section class="app-card p-6">
        <div class="flex items-center gap-2 mb-4">
          <svg lucidePackageSearch [size]="18" style="color: var(--brand-primary)"></svg>
          <h2 class="text-base font-bold text-slate-800 m-0">Cek Stok Produk per Gudang</h2>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div class="lg:col-span-7 flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Cari Produk / Obat</label>
            <app-product-autocomplete
              placeholder="Ketik minimal 2 huruf nama atau kode obat..."
              (productSelected)="onProductSelected($event)"
            />
          </div>

          @if (selectedProduct(); as prod) {
            <div class="lg:col-span-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                (click)="loadStock()"
                [disabled]="loading()"
                class="btn-secondary-outline"
              >
                <svg lucideRefreshCw [size]="14"></svg>
                <span>Refresh Stok</span>
              </button>
            </div>
          }
        </div>

        <!-- Product Summary Strip -->
        @if (selectedProduct(); as prod) {
          <div class="mt-5 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div class="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
              <div class="text-[11px] font-medium text-slate-400">Kode & Nama Obat</div>
              <div class="font-mono text-xs font-bold mt-0.5" style="color: var(--brand-primary)">
                {{ prod.code }}
              </div>
              <div class="text-xs font-semibold text-slate-800 truncate mt-0.5" [title]="prod.name">
                {{ prod.name }}
              </div>
            </div>

            <div class="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
              <div class="text-[11px] font-medium text-slate-400">Konversi Satuan</div>
              <div class="text-xs font-bold text-slate-800 mt-1">
                1 {{ prod.bigUom?.name || 'Box' }} = {{ prod.qtyUom || 1 }} {{ prod.smallUom?.name || 'Pcs' }}
              </div>
              <div class="text-[11px] text-slate-400 mt-0.5">
                Satuan stok: {{ prod.smallUom?.name || '-' }}
              </div>
            </div>

            <div class="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
              <div class="text-[11px] font-medium text-slate-400">HPP / Harga Jual</div>
              <div class="text-xs font-bold text-slate-800 mt-1">
                Rp {{ (prod.hpp || 0) | number: '1.0-0' }}
              </div>
              <div class="text-[11px] text-slate-500 mt-0.5">
                Jual: Rp {{ (prod.sellPrice || 0) | number: '1.0-0' }}
              </div>
            </div>

            <div
              class="rounded-xl border p-3.5"
              style="background: color-mix(in srgb, var(--brand-primary) 7%, white); border-color: color-mix(in srgb, var(--brand-primary) 25%, white)"
            >
              <div class="text-[11px] font-semibold text-slate-500">Total Stok (Semua Gudang)</div>
              <div class="text-xl font-extrabold mt-0.5" style="color: var(--brand-primary)">
                {{ totalQty() | number: '1.0-0' }}
                <span class="text-xs font-semibold text-slate-600">{{ prod.smallUom?.name || '' }}</span>
              </div>
            </div>
          </div>
        }
      </section>

      <!-- Stock per Warehouse Table -->
      <section class="app-card p-6">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <svg lucideBoxes [size]="18" style="color: var(--brand-primary)"></svg>
            <div>
              <h2 class="text-base font-bold text-slate-800 m-0">Distribusi Stok per Gudang Aktif</h2>
              <p class="text-xs text-slate-400 mt-0.5">
                Klik "Kartu Stok" untuk melihat riwayat keluar-masuk produk pada gudang terkait
              </p>
            </div>
          </div>
        </div>

        <div class="overflow-x-auto rounded-xl border border-slate-200/70">
          <table class="app-table min-w-[46rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-32">Kode Gudang</th>
                <th>Nama Gudang</th>
                <th class="w-36 !text-right">Stok Tersedia</th>
                <th class="w-32 !text-center">Kondisi</th>
                <th class="w-40">Last Update</th>
                <th class="w-36 !text-center">Kartu Stok</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (r of [1, 2, 3]; track r) {
                  <tr><td colspan="7"><div class="h-7 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
                }
              } @else if (!selectedProduct()) {
                <tr>
                  <td colspan="7" class="text-center py-12 text-slate-400">
                    Pilih produk / obat pada kotak pencarian di atas untuk menampilkan stok per gudang.
                  </td>
                </tr>
              } @else {
                @for (item of items(); track item.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500 font-medium">
                      {{ (page() - 1) * pageSize + i + 1 }}
                    </td>
                    <td class="font-mono text-xs font-bold text-slate-700">
                      {{ item.warehouse?.code || ('WH-' + item.warehouseId) }}
                    </td>
                    <td class="font-semibold text-slate-800">
                      {{ item.warehouse?.name || ('Gudang #' + item.warehouseId) }}
                    </td>
                    <td class="text-right font-mono text-sm font-extrabold text-slate-900">
                      {{ item.qty | number: '1.0-0' }}
                      <span class="text-[11px] font-normal text-slate-400 ml-1">
                        {{ selectedProduct()?.smallUom?.name || '' }}
                      </span>
                    </td>
                    <td class="text-center">
                      @if (item.qty <= 0) {
                        <span class="inline-flex px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                          Kosong
                        </span>
                      } @else if (item.qty <= 10) {
                        <span class="inline-flex px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                          Menipis
                        </span>
                      } @else {
                        <span class="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                          Tersedia
                        </span>
                      }
                    </td>
                    <td>
                      <div class="text-xs text-slate-700">{{ item.lastUpdateBy || '-' }}</div>
                      <div class="text-[11px] text-slate-400">
                        {{ item.lastUpdate ? (item.lastUpdate | date: 'dd MMM yyyy HH:mm') : '-' }}
                      </div>
                    </td>
                    <td class="text-center">
                      <button
                        type="button"
                        (click)="openHistory(item)"
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition"
                      >
                        <svg lucideHistory [size]="13" style="color: var(--brand-primary)"></svg>
                        <span>Kartu Stok</span>
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="text-center py-10 text-slate-400">
                      Belum ada catatan stok untuk obat ini di gudang aktif manapun.
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [page]="page()"
          [pageSize]="pageSize"
          [totalItems]="totalItems()"
          (pageChange)="onPageChange($event)"
        />
      </section>
    </div>
  `,
})
export class StockComponent {
  private readonly service = inject(StockService);
  private readonly router = inject(Router);

  readonly selectedProduct = signal<Product | null>(null);
  readonly items = signal<StockItem[]>([]);
  readonly loading = signal(false);
  readonly page = signal(1);
  readonly pageSize = APP_DEFAULTS.pageSize;
  readonly totalItems = signal(0);

  readonly totalQty = computed(() =>
    this.items().reduce((acc, s) => acc + (Number(s.qty) || 0), 0)
  );

  onProductSelected(product: Product | null): void {
    this.selectedProduct.set(product);
    this.page.set(1);
    if (!product) {
      this.items.set([]);
      this.totalItems.set(0);
      return;
    }
    this.loadStock();
  }

  loadStock(): void {
    const prod = this.selectedProduct();
    if (!prod) return;
    this.loading.set(true);
    this.service
      .getByProductId(prod.id, this.page(), this.pageSize)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.items.set(res?.contents ?? []);
          this.totalItems.set(res?.totalRow ?? 0);
        },
        error: () => this.items.set([]),
      });
  }

  onPageChange(p: number): void {
    this.page.set(p);
    this.loadStock();
  }

  openHistory(item: StockItem): void {
    const prod = this.selectedProduct();
    if (!prod) return;
    this.router.navigate(['/main/history-stock'], {
      queryParams: {
        code: prod.code,
        name: prod.name,
        warehouseId: item.warehouseId,
      },
    });
  }
}

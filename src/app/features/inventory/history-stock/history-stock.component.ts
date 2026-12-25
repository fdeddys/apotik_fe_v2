import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideArrowDownLeft,
  LucideArrowUpRight,
  LucideHistory,
  LucideRotateCcw,
  LucideSearch,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppProductAutocompleteComponent } from '../../../shared/ui/product-autocomplete/app-product-autocomplete.component';
import { Warehouse } from '../../master/master-basic.models';
import { WarehouseService } from '../../master/warehouse/warehouse.service';
import { Product } from '../../master/product/product.model';
import { HistoryStock, HistoryStockService } from './history-stock.service';

@Component({
  selector: 'app-history-stock',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppPaginationComponent,
    AppProductAutocompleteComponent,
    LucideHistory,
    LucideSearch,
    LucideRotateCcw,
    LucideArrowDownLeft,
    LucideArrowUpRight,
  ],
  template: `
    <div class="space-y-6">
      <!-- Filter Card -->
      <section class="app-card p-6">
        <div class="flex items-center gap-2 mb-4">
          <svg lucideHistory [size]="18" style="color: var(--brand-primary)"></svg>
          <h2 class="text-base font-bold text-slate-800 m-0">Kartu Stok (History Mutasi Produk)</h2>
        </div>

        <form (ngSubmit)="onSearch()" class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div class="md:col-span-5 flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">
                Produk / Obat <span class="text-rose-500">*</span>
              </label>
              <app-product-autocomplete
                #productPicker
                placeholder="Ketik minimal 2 huruf nama obat..."
                (productSelected)="onProductPicked($event)"
              />
              @if (productCode()) {
                <div class="text-[11px] text-slate-500">
                  Terpilih: <b class="font-mono text-slate-800">{{ productCode() }}</b>
                  @if (productName()) { — {{ productName() }} }
                </div>
              }
            </div>

            <div class="md:col-span-3 flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">
                Gudang <span class="text-rose-500">*</span>
              </label>
              <select
                name="warehouseId"
                class="app-select"
                [ngModel]="warehouseId()"
                (ngModelChange)="warehouseId.set(+$event)"
              >
                @for (wh of warehouses(); track wh.id) {
                  <option [ngValue]="wh.id">{{ wh.name }}</option>
                }
              </select>
            </div>

            <div class="md:col-span-2 flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Awal</label>
              <input
                type="date"
                name="startDate"
                [ngModel]="startDate()"
                (ngModelChange)="startDate.set($event)"
                class="app-input"
              />
            </div>

            <div class="md:col-span-2 flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Akhir</label>
              <input
                type="date"
                name="endDate"
                [ngModel]="endDate()"
                (ngModelChange)="endDate.set($event)"
                class="app-input"
              />
            </div>
          </div>

          <div class="flex items-center gap-2.5">
            <button type="submit" class="btn-brand-gradient inline-flex items-center gap-2 text-xs">
              <svg lucideSearch [size]="15"></svg>
              <span>Tampilkan Kartu Stok</span>
            </button>
            <button type="button" (click)="onReset()" class="btn-secondary-outline">
              <svg lucideRotateCcw [size]="14"></svg>
              <span>Reset</span>
            </button>
          </div>
        </form>
      </section>

      <!-- Summary KPI Strip (when data loaded) -->
      @if (items().length > 0) {
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="app-card p-4 flex items-center justify-between">
            <div>
              <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Masuk (Halaman Ini)</div>
              <div class="text-lg font-extrabold text-emerald-600 mt-0.5">
                +{{ pageDebet() | number: '1.0-0' }}
                <span class="text-xs font-medium text-slate-400">{{ items()[0].satuan || '' }}</span>
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <svg lucideArrowDownLeft [size]="18"></svg>
            </div>
          </div>

          <div class="app-card p-4 flex items-center justify-between">
            <div>
              <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Keluar (Halaman Ini)</div>
              <div class="text-lg font-extrabold text-rose-600 mt-0.5">
                -{{ pageKredit() | number: '1.0-0' }}
                <span class="text-xs font-medium text-slate-400">{{ items()[0].satuan || '' }}</span>
              </div>
            </div>
            <div class="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <svg lucideArrowUpRight [size]="18"></svg>
            </div>
          </div>

          <div class="app-card p-4 flex items-center justify-between">
            <div>
              <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Saldo Terbaru</div>
              <div class="text-lg font-extrabold mt-0.5" style="color: var(--brand-primary)">
                {{ items()[0].saldo | number: '1.0-0' }}
                <span class="text-xs font-medium text-slate-400">{{ items()[0].satuan || '' }}</span>
              </div>
            </div>
            <div class="text-right text-[11px] text-slate-400">
              Total {{ totalItems() | number: '1.0-0' }} mutasi
            </div>
          </div>
        </div>
      }

      <!-- History Table Card -->
      <section class="app-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="text-base font-bold text-slate-800 m-0">Riwayat Transaksi Stok</h2>
            <p class="text-xs text-slate-400 mt-0.5">Diurutkan dari transaksi paling baru ke paling lama</p>
          </div>

          <div class="flex items-center gap-2 text-xs text-slate-600">
            <span>Show</span>
            <select
              class="app-select !w-20 !h-9"
              [ngModel]="pageSize()"
              (ngModelChange)="onPageSizeChange($event)"
            >
              @for (size of pageSizeOptions; track size) {
                <option [ngValue]="size">{{ size }}</option>
              }
            </select>
            <span>entries</span>
          </div>
        </div>

        <div class="overflow-x-auto rounded-xl border border-slate-200/70">
          <table class="app-table min-w-[68rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-32">Tanggal</th>
                <th class="w-36">No. Referensi</th>
                <th>Keterangan</th>
                <th class="w-24 !text-right">Masuk</th>
                <th class="w-24 !text-right">Keluar</th>
                <th class="w-28 !text-right">Saldo</th>
                <th class="w-28 !text-right">HPP</th>
                <th class="w-28 !text-right">Harga</th>
                <th class="w-32">User</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (r of [1, 2, 3, 4, 5]; track r) {
                  <tr><td colspan="10"><div class="h-7 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
                }
              } @else if (!hasSearched()) {
                <tr>
                  <td colspan="10" class="text-center py-12 text-slate-400">
                    Pilih produk, gudang, dan rentang tanggal lalu klik "Tampilkan Kartu Stok".
                  </td>
                </tr>
              } @else {
                @for (h of items(); track h.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500 font-medium">
                      {{ (page() - 1) * pageSize() + i + 1 }}
                    </td>
                    <td class="text-xs text-slate-600 whitespace-nowrap">
                      {{ h.transDate ? (h.transDate | date: 'dd MMM yyyy') : '-' }}
                    </td>
                    <td class="font-mono text-xs font-bold" style="color: var(--brand-primary)">
                      {{ h.reffNo || '-' }}
                    </td>
                    <td>
                      <span class="inline-flex px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {{ h.description || '-' }}
                      </span>
                    </td>
                    <td class="text-right font-mono text-xs font-bold text-emerald-600">
                      {{ h.debet > 0 ? '+' + (h.debet | number: '1.0-0') : '-' }}
                    </td>
                    <td class="text-right font-mono text-xs font-bold text-rose-600">
                      {{ h.kredit > 0 ? '-' + (h.kredit | number: '1.0-0') : '-' }}
                    </td>
                    <td class="text-right font-mono text-xs font-extrabold text-slate-900">
                      {{ h.saldo | number: '1.0-0' }}
                      <span class="text-[10px] font-normal text-slate-400">{{ h.satuan || '' }}</span>
                    </td>
                    <td class="text-right font-mono text-xs text-slate-600">
                      {{ h.hpp ? ('Rp ' + (h.hpp | number: '1.0-0')) : '-' }}
                    </td>
                    <td class="text-right font-mono text-xs text-slate-600">
                      {{ h.price ? ('Rp ' + (h.price | number: '1.0-0')) : '-' }}
                    </td>
                    <td>
                      <div class="text-xs text-slate-700">{{ h.lastUpdateBy || '-' }}</div>
                      <div class="text-[10px] text-slate-400">
                        {{ h.lastUpdate ? (h.lastUpdate | date: 'dd/MM/yy HH:mm') : '' }}
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="10" class="text-center py-10 text-slate-400">
                      Tidak ada mutasi stok untuk produk ini pada periode dan gudang yang dipilih.
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [page]="page()"
          [pageSize]="pageSize()"
          [totalItems]="totalItems()"
          (pageChange)="onPageChange($event)"
        />
      </section>
    </div>
  `,
})
export class HistoryStockComponent implements OnInit {
  private readonly service = inject(HistoryStockService);
  private readonly warehouseService = inject(WarehouseService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly productPicker = viewChild<AppProductAutocompleteComponent>('productPicker');

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly warehouses = signal<Warehouse[]>([]);
  readonly items = signal<HistoryStock[]>([]);
  readonly loading = signal(false);
  readonly hasSearched = signal(false);

  readonly productCode = signal('');
  readonly productName = signal('');
  readonly warehouseId = signal<number>(0);
  readonly startDate = signal(this.getDefaultStartDate());
  readonly endDate = signal(DateApiUtil.toYmd());

  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  readonly pageDebet = computed(() =>
    this.items().reduce((s, r) => s + (Number(r.debet) || 0), 0)
  );
  readonly pageKredit = computed(() =>
    this.items().reduce((s, r) => s + (Number(r.kredit) || 0), 0)
  );

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const initCode = qp.get('code') || '';
    const initName = qp.get('name') || '';
    const initWh = Number(qp.get('warehouseId') || 0);

    if (initCode) this.productCode.set(initCode);
    if (initName) this.productName.set(initName);

    this.warehouseService
      .getAll()
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        const list = res?.contents ?? [];
        this.warehouses.set(list);
        if (initWh > 0) {
          this.warehouseId.set(initWh);
        } else if (list.length > 0) {
          this.warehouseId.set(list[0].id);
        }

        if (initCode && this.warehouseId() > 0) {
          this.loadData();
        }
      });
  }

  private getDefaultStartDate(): string {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return DateApiUtil.toYmd(d);
  }

  onProductPicked(prod: Product | null): void {
    if (!prod) {
      this.productCode.set('');
      this.productName.set('');
      return;
    }
    this.productCode.set(prod.code ?? '');
    this.productName.set(prod.name ?? '');
    if (this.warehouseId() > 0) {
      this.page.set(1);
      this.loadData();
    }
  }

  loadData(): void {
    if (!this.productCode()) {
      this.toast.warning('Produk Belum Dipilih', 'Pilih produk terlebih dahulu untuk melihat Kartu Stok.');
      return;
    }
    if (!this.warehouseId()) {
      this.toast.warning('Gudang Belum Dipilih', 'Pilih gudang terlebih dahulu.');
      return;
    }

    this.hasSearched.set(true);
    this.loading.set(true);
    this.service
      .filter(
        {
          startDate: this.startDate(),
          endDate: this.endDate(),
          productCode: this.productCode(),
          warehouseId: Number(this.warehouseId()),
        },
        this.page(),
        this.pageSize()
      )
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.items.set(res?.contents ?? []);
          this.totalItems.set(res?.totalRow ?? 0);
        },
        error: () => this.items.set([]),
      });
  }

  onSearch(): void {
    this.page.set(1);
    this.loadData();
  }

  onReset(): void {
    this.productCode.set('');
    this.productName.set('');
    this.productPicker()?.clear(false);
    this.startDate.set(this.getDefaultStartDate());
    this.endDate.set(DateApiUtil.toYmd());
    this.items.set([]);
    this.totalItems.set(0);
    this.hasSearched.set(false);
    this.page.set(1);
  }

  onPageChange(p: number): void {
    this.page.set(p);
    this.loadData();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(Number(size));
    this.page.set(1);
    if (this.hasSearched()) this.loadData();
  }
}

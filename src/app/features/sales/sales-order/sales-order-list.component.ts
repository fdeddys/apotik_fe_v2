import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { LucidePlus, LucideRotateCcw, LucideSearch } from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { FileDownloadUtil } from '../../../core/api/file-download.util';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { SalesOrder } from './sales-order.model';
import { SalesOrderService } from './sales-order.service';

@Component({
  selector: 'app-sales-order-list',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    AppActionMenuComponent,
    LucidePlus,
    LucideSearch,
    LucideRotateCcw,
  ],
  template: `
    <div class="space-y-6">
      <section class="app-card p-6">
        <h2 class="text-base font-bold text-slate-800 mb-4">
          Filter {{ isCash() ? 'Direct Sales (POS Tunai)' : 'Sales Order (Penjualan Kredit)' }}
        </h2>
        <form (ngSubmit)="onSearch()" class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">No. Sales Order (SO)</label>
              <input
                type="text"
                name="orderNo"
                [ngModel]="orderNo()"
                (ngModelChange)="orderNo.set($event)"
                placeholder="Cari nomor SO..."
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Nama Pelanggan / Pasien</label>
              <input
                type="text"
                name="pelangganName"
                [ngModel]="pelangganName()"
                (ngModelChange)="pelangganName.set($event)"
                placeholder="Cari nama pelanggan..."
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Status</label>
              <select
                name="status"
                class="app-select"
                [ngModel]="status()"
                (ngModelChange)="status.set($event)"
              >
                <option value="-1">Semua Status</option>
                <option value="10">Outstanding</option>
                <option value="20">Approved</option>
                <option value="30">Cancel / Reject</option>
                <option value="40">Invoice</option>
                <option value="50">Paid</option>
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Awal</label>
              <input
                type="date"
                name="startDate"
                [ngModel]="startDate()"
                (ngModelChange)="startDate.set($event)"
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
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
              <span>Cari</span>
            </button>
            <button type="button" (click)="onReset()" class="btn-secondary-outline">
              <svg lucideRotateCcw [size]="14"></svg>
              <span>Reset Filter</span>
            </button>
          </div>
        </form>
      </section>

      <section class="app-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 class="text-base font-bold text-slate-800">
              {{ isCash() ? 'Daftar Direct Sales (Penjualan Tunai)' : 'Daftar Sales Order (Penjualan Kredit)' }}
            </h2>
            <p class="text-xs text-slate-400 mt-0.5">
              {{ isCash()
                ? 'Penjualan langsung apotek — setelah Approve lanjut ke menu Kasir / Direct Sales Payment'
                : 'Penjualan faktur kredit ke instansi / klinik / customer terdaftar' }}
            </p>
          </div>
          <button
            type="button"
            (click)="createNew()"
            class="btn-brand-gradient inline-flex items-center gap-2 text-xs self-start sm:self-auto"
          >
            <svg lucidePlus [size]="16"></svg>
            <span>{{ isCash() ? 'Transaksi Tunai Baru' : 'Buat Sales Order' }}</span>
          </button>
        </div>

        <div class="flex items-center gap-2 text-xs text-slate-600 mb-4">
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

        <div class="overflow-x-auto rounded-xl border border-slate-200/70">
          <table class="app-table min-w-[62rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-28">Action</th>
                <th class="w-32">Status</th>
                <th>No. SO</th>
                <th class="w-32">Tanggal</th>
                <th>{{ isCash() ? 'Pelanggan / Pasien' : 'Customer' }}</th>
                @if (!isCash()) {
                  <th>Pelanggan</th>
                }
                <th class="w-36 !text-right">Grand Total</th>
                <th class="w-36">Last Update</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (r of [1, 2, 3, 4, 5]; track r) {
                  <tr><td [attr.colspan]="isCash() ? 8 : 9"><div class="h-7 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
                }
              } @else {
                @for (item of items(); track item.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500 font-medium">
                      {{ (page() - 1) * pageSize() + i + 1 }}
                    </td>
                    <td><app-action-menu [items]="getRowActions(item)" /></td>
                    <td><app-status-badge [status]="item.status" /></td>
                    <td>
                      <button
                        type="button"
                        (click)="openDetail(item)"
                        class="font-mono text-xs font-bold hover:underline cursor-pointer text-left"
                        style="color: var(--brand-primary)"
                      >
                        {{ item.salesOrderNo || ('#' + item.id) }}
                      </button>
                      @if (item.invoiceNo) {
                        <div class="text-[10px] font-mono text-slate-400">INV: {{ item.invoiceNo }}</div>
                      }
                    </td>
                    <td class="text-xs text-slate-600 whitespace-nowrap">
                      {{ item.orderDate ? (item.orderDate | date: 'dd MMM yyyy') : '-' }}
                    </td>
                    <td class="font-semibold text-slate-800">
                      @if (isCash()) {
                        {{ item.pelanggan?.nama || 'Pelanggan Umum' }}
                      } @else {
                        {{ item.customer?.name || '-' }}
                      }
                    </td>
                    @if (!isCash()) {
                      <td class="text-xs text-slate-600">{{ item.pelanggan?.nama || '-' }}</td>
                    }
                    <td class="text-right font-mono font-bold text-slate-800">
                      Rp {{ (item.grandTotal || item.total || 0) | number: '1.0-0' }}
                    </td>
                    <td>
                      <div class="text-xs text-slate-700">{{ item.lastUpdateBy || '-' }}</div>
                      <div class="text-[11px] text-slate-400">
                        {{ item.lastUpdate ? (item.lastUpdate | date: 'dd MMM yyyy') : '-' }}
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td [attr.colspan]="isCash() ? 8 : 9" class="text-center py-10 text-slate-400">
                      Belum ada transaksi pada periode ini.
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
export class SalesOrderListComponent implements OnInit {
  private readonly service = inject(SalesOrderService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly isCash = signal(false);
  readonly filterKey = computed(() =>
    this.isCash() ? 'apotik_v2_direct_sales_filter' : 'apotik_v2_sales_order_filter'
  );
  readonly routeBase = computed(() => (this.isCash() ? '/main/direct-sales' : '/main/sales-order'));

  readonly items = signal<SalesOrder[]>([]);
  readonly loading = signal(false);

  readonly orderNo = signal('');
  readonly pelangganName = signal('');
  readonly startDate = signal(DateApiUtil.toYmd());
  readonly endDate = signal(DateApiUtil.toYmd());
  readonly status = signal<string>('-1');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  ngOnInit(): void {
    this.isCash.set(Boolean(this.route.snapshot.data['cash']));
    this.restoreFilter();
    this.loadData();
  }

  loadData(): void {
    this.persistFilter();
    this.loading.set(true);
    this.service
      .filter(
        {
          orderNumber: this.orderNo().trim(),
          pelangganName: this.pelangganName().trim(),
          startDate: DateApiUtil.toIsoWib(this.startDate()),
          endDate: DateApiUtil.toIsoWibEnd(this.endDate()),
          internalStatus: this.status(),
          isCash: this.isCash(),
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
    const today = DateApiUtil.toYmd();
    this.orderNo.set('');
    this.pelangganName.set('');
    this.startDate.set(today);
    this.endDate.set(today);
    this.status.set('-1');
    this.page.set(1);
    try {
      sessionStorage.removeItem(this.filterKey());
    } catch {
      // ignore
    }
    this.loadData();
  }

  onPageChange(p: number): void {
    this.page.set(p);
    this.loadData();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(Number(size));
    this.page.set(1);
    this.loadData();
  }

  createNew(): void {
    this.router.navigate([this.routeBase(), 0]);
  }

  openDetail(item: SalesOrder): void {
    this.router.navigate([this.routeBase(), item.id]);
  }

  getRowActions(item: SalesOrder): RowActionItem[] {
    const actions: RowActionItem[] = [
      {
        label: item.status === 10 || item.status === 0 ? 'Edit Transaksi' : 'Lihat Detail',
        action: () => this.openDetail(item),
      },
    ];
    if (item.status === 20 || item.status === 40 || item.status === 50) {
      actions.push({
        label: this.isCash() ? 'Print Struk / Invoice (PDF)' : 'Print Invoice (PDF)',
        action: () =>
          this.service.printInvoice(item.id).subscribe({
            next: (blob) => FileDownloadUtil.openPdfBlob(blob),
          }),
      });
      if (!this.isCash()) {
        actions.push({
          label: 'Print Sales Order (PDF)',
          action: () =>
            this.service.printSo(item.id).subscribe({
              next: (blob) => FileDownloadUtil.openPdfBlob(blob),
            }),
        });
      }
    }
    return actions;
  }

  private persistFilter(): void {
    try {
      sessionStorage.setItem(
        this.filterKey(),
        JSON.stringify({
          orderNo: this.orderNo(),
          pelangganName: this.pelangganName(),
          startDate: this.startDate(),
          endDate: this.endDate(),
          status: this.status(),
          page: this.page(),
        })
      );
    } catch {
      // ignore
    }
  }

  private restoreFilter(): void {
    try {
      const raw = sessionStorage.getItem(this.filterKey());
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.orderNo !== undefined) this.orderNo.set(saved.orderNo);
      if (saved.pelangganName !== undefined) this.pelangganName.set(saved.pelangganName);
      if (saved.startDate) this.startDate.set(saved.startDate);
      if (saved.endDate) this.endDate.set(saved.endDate);
      if (saved.status !== undefined) this.status.set(String(saved.status));
      if (saved.page) this.page.set(Number(saved.page));
    } catch {
      // ignore
    }
  }
}

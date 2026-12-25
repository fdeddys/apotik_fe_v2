import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { LucidePlus, LucideRotateCcw, LucideSearch } from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { Payment, PaymentService } from './payment.service';

@Component({
  selector: 'app-payment-list',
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
        <h2 class="text-base font-bold text-slate-800 mb-4">Filter Pelunasan Piutang Customer</h2>
        <form (ngSubmit)="onSearch()" class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">No. Pembayaran</label>
              <input
                type="text"
                name="paymentNo"
                [ngModel]="paymentNo()"
                (ngModelChange)="paymentNo.set($event)"
                placeholder="Cari nomor pembayaran..."
                class="app-input"
              />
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
            <h2 class="text-base font-bold text-slate-800">Daftar Pelunasan Piutang (AR Payment)</h2>
            <p class="text-xs text-slate-400 mt-0.5">
              Alokasi pembayaran piutang customer terhadap Faktur Sales Order & Retur Penjualan
            </p>
          </div>
          <button
            type="button"
            (click)="createNew()"
            class="btn-brand-gradient inline-flex items-center gap-2 text-xs self-start sm:self-auto"
          >
            <svg lucidePlus [size]="16"></svg>
            <span>Buat Pelunasan</span>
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
                <th>No. Pembayaran</th>
                <th class="w-32">Tanggal</th>
                <th>Customer</th>
                <th class="w-32 !text-right">Total Faktur</th>
                <th class="w-28 !text-right">Retur</th>
                <th class="w-32 !text-right">Dibayar</th>
                <th class="w-36">Last Update</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (r of [1, 2, 3, 4]; track r) {
                  <tr><td colspan="10"><div class="h-7 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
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
                        {{ item.paymentNo || ('#' + item.id) }}
                      </button>
                    </td>
                    <td class="text-xs text-slate-600 whitespace-nowrap">
                      {{ item.paymentDate ? item.paymentDate.substring(0, 10) : '-' }}
                    </td>
                    <td class="font-semibold text-slate-800">
                      {{ item.Customer?.name || item.customer?.name || (item.isCash ? 'Direct Sales (Tunai)' : '-') }}
                    </td>
                    <td class="text-right font-mono text-xs text-slate-700">
                      Rp {{ (item.totalOrder || 0) | number: '1.0-0' }}
                    </td>
                    <td class="text-right font-mono text-xs text-rose-600">
                      {{ item.totalReturn ? ('-Rp ' + (item.totalReturn | number: '1.0-0')) : '-' }}
                    </td>
                    <td class="text-right font-mono text-xs font-bold text-emerald-700">
                      Rp {{ (item.totalPayment || 0) | number: '1.0-0' }}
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
                    <td colspan="10" class="text-center py-10 text-slate-400">
                      Belum ada data pelunasan piutang pada periode ini.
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
export class PaymentListComponent implements OnInit {
  private readonly service = inject(PaymentService);
  private readonly router = inject(Router);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<Payment[]>([]);
  readonly loading = signal(false);

  readonly paymentNo = signal('');
  readonly startDate = signal(DateApiUtil.toYmd());
  readonly endDate = signal(DateApiUtil.toYmd());
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.service
      .filter(
        {
          paymentNo: this.paymentNo().trim(),
          startDate: DateApiUtil.toPaymentSupplierStart(this.startDate()),
          endDate: DateApiUtil.toPaymentSupplierEnd(this.endDate()),
          isCash: false,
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
    this.paymentNo.set('');
    this.startDate.set(today);
    this.endDate.set(today);
    this.page.set(1);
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
    this.router.navigate(['/main/payment', 0]);
  }

  openDetail(item: Payment): void {
    this.router.navigate(['/main/payment', item.id]);
  }

  getRowActions(item: Payment): RowActionItem[] {
    return [
      {
        label: item.status === 10 || item.status === 0 ? 'Edit Pelunasan' : 'Lihat Detail',
        action: () => this.openDetail(item),
      },
    ];
  }
}

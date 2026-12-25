import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideBanknote,
  LucideCalculator,
  LucideCheckCircle2,
  LucidePlus,
  LucidePrinter,
  LucideRotateCcw,
  LucideSearch,
  LucideTrash2,
  LucideXCircle,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { FileDownloadUtil } from '../../../core/api/file-download.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import { Lookup } from '../../admin/lookup/lookup.model';
import { LookupService } from '../../admin/lookup/lookup.service';
import { CUSTOMER_CASH_ID, SalesOrderDetail } from '../sales-order/sales-order.model';
import { SalesOrderService } from '../sales-order/sales-order.service';
import { Payment, PaymentDetail, PaymentService } from '../payment/payment.service';
import {
  DirectSalesPaymentRow,
  DirectSalesPaymentService,
} from './direct-sales-payment.service';

@Component({
  selector: 'app-direct-sales-payment',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppDialogComponent,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    LucideBanknote,
    LucideSearch,
    LucideRotateCcw,
    LucideCheckCircle2,
    LucideXCircle,
    LucidePrinter,
    LucidePlus,
    LucideTrash2,
    LucideCalculator,
  ],
  template: `
    <div class="space-y-6">
      <!-- Filter Card -->
      <section class="app-card p-6">
        <div class="flex items-center gap-2 mb-4">
          <svg lucideBanknote [size]="18" style="color: var(--brand-primary)"></svg>
          <h2 class="text-base font-bold text-slate-800 m-0">Kasir — Pembayaran Direct Sales (POS Tunai)</h2>
        </div>

        <form (ngSubmit)="onSearch()" class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">No. Sales Order</label>
              <input
                type="text"
                name="soNo"
                [ngModel]="salesOrderNo()"
                (ngModelChange)="salesOrderNo.set($event)"
                placeholder="Cari no SO..."
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">No. Pembayaran</label>
              <input
                type="text"
                name="payNo"
                [ngModel]="paymentNo()"
                (ngModelChange)="paymentNo.set($event)"
                placeholder="Cari no bayar..."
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

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Status Bayar</label>
              <select
                name="paymentStatus"
                class="app-select"
                [ngModel]="paymentStatus()"
                (ngModelChange)="paymentStatus.set(+$event)"
              >
                <option [ngValue]="0">Semua Status</option>
                <option [ngValue]="10">Draft Bayar</option>
                <option [ngValue]="20">Lunas (Approved)</option>
                <option [ngValue]="30">Batal (Rejected)</option>
              </select>
            </div>
          </div>

          <div class="flex items-center gap-2.5">
            <button type="submit" class="btn-brand-gradient inline-flex items-center gap-2 text-xs">
              <svg lucideSearch [size]="15"></svg>
              <span>Cari Antrian Kasir</span>
            </button>
            <button type="button" (click)="onReset()" class="btn-secondary-outline">
              <svg lucideRotateCcw [size]="14"></svg>
              <span>Reset</span>
            </button>
          </div>
        </form>
      </section>

      <!-- Queue Table Card -->
      <section class="app-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="text-base font-bold text-slate-800 m-0">Antrian Pembayaran Kasir</h2>
            <p class="text-xs text-slate-400 mt-0.5">
              Klik "Proses Bayar" untuk menerima pembayaran tunai/split payment & mencetak struk
            </p>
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
          <table class="app-table min-w-[58rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-36 !text-center">Aksi Kasir</th>
                <th>No. Direct Sales</th>
                <th class="w-32">Tanggal</th>
                <th class="w-32">Status SO</th>
                <th>No. Pembayaran</th>
                <th class="w-32">Status Bayar</th>
                <th class="w-36 !text-right">Total Belanja</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (r of [1, 2, 3, 4, 5]; track r) {
                  <tr><td colspan="8"><div class="h-7 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
                }
              } @else {
                @for (row of items(); track row.salesOrderId; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500 font-medium">
                      {{ (page() - 1) * pageSize() + i + 1 }}
                    </td>
                    <td class="text-center">
                      @if (row.paymentStatus === 20) {
                        <div class="inline-flex items-center gap-1">
                          <button
                            type="button"
                            (click)="openKasirModal(row)"
                            class="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            (click)="printStruk(row.salesOrderId)"
                            class="p-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                            title="Cetak Struk PDF"
                          >
                            <svg lucidePrinter [size]="14"></svg>
                          </button>
                        </div>
                      } @else if (row.soStatus === 60 || row.paymentStatus === 30) {
                        <button
                          type="button"
                          (click)="openKasirModal(row)"
                          class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-500 cursor-pointer"
                        >
                          Lihat
                        </button>
                      } @else {
                        <button
                          type="button"
                          (click)="openKasirModal(row)"
                          class="btn-brand-gradient !px-3 !py-1.5 text-xs inline-flex items-center gap-1.5"
                        >
                          <svg lucideBanknote [size]="14"></svg>
                          <span>Proses Bayar</span>
                        </button>
                      }
                    </td>
                    <td class="font-mono text-xs font-bold" style="color: var(--brand-primary)">
                      {{ row.salesOrderNo }}
                    </td>
                    <td class="text-xs text-slate-600 whitespace-nowrap">
                      {{ row.orderDate ? (row.orderDate | date: 'dd MMM yyyy') : '-' }}
                    </td>
                    <td><app-status-badge [status]="row.soStatus" /></td>
                    <td class="font-mono text-xs text-slate-700">{{ row.paymentNo || '-' }}</td>
                    <td>
                      @if (row.paymentStatus === 0) {
                        <span class="inline-flex px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                          Belum Bayar
                        </span>
                      } @else {
                        <app-status-badge [status]="row.paymentStatus" />
                      }
                    </td>
                    <td class="text-right font-mono text-sm font-extrabold text-slate-900">
                      Rp {{ (row.salesOrderGrandTotal || 0) | number: '1.0-0' }}
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="text-center py-10 text-slate-400">
                      Tidak ada transaksi Direct Sales pada periode ini.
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

    <!-- Kasir Checkout Modal -->
    <app-dialog
      [visible]="modalVisible()"
      (visibleChange)="modalVisible.set($event)"
      [title]="'Pembayaran Kasir — ' + (activeRow()?.salesOrderNo || '')"
      [subtitle]="activePayment()?.paymentNo ? 'No. Bayar: ' + activePayment()!.paymentNo : 'Pembayaran langsung / split payment'"
      maxWidth="56rem"
    >
      @if (activeRow(); as row) {
        <div class="space-y-5">
          <!-- KPI Strip -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
              <div class="text-[11px] font-semibold text-slate-400">Total Tagihan</div>
              <div class="text-lg font-extrabold text-slate-900 font-mono mt-0.5">
                Rp {{ row.salesOrderGrandTotal | number: '1.0-0' }}
              </div>
            </div>

            <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
              <div class="text-[11px] font-semibold text-slate-400">Total Dialokasikan</div>
              <div class="text-lg font-extrabold font-mono mt-0.5" style="color: var(--brand-primary)">
                Rp {{ totalPaid() | number: '1.0-0' }}
              </div>
            </div>

            <div
              class="rounded-xl border p-3.5"
              [class.bg-emerald-50]="remainingToPay() === 0"
              [class.border-emerald-200]="remainingToPay() === 0"
              [class.bg-amber-50]="remainingToPay() !== 0"
              [class.border-amber-200]="remainingToPay() !== 0"
            >
              <div class="text-[11px] font-semibold text-slate-500">
                {{ remainingToPay() === 0 ? 'Status Pembayaran' : (remainingToPay() > 0 ? 'Kurang Bayar' : 'Kelebihan Bayar') }}
              </div>
              <div
                class="text-lg font-extrabold font-mono mt-0.5"
                [class.text-emerald-700]="remainingToPay() === 0"
                [class.text-amber-800]="remainingToPay() > 0"
                [class.text-rose-600]="remainingToPay() < 0"
              >
                @if (remainingToPay() === 0) {
                  LUNAS / PAS
                } @else {
                  Rp {{ remainingToPay() | number: '1.0-0' }}
                }
              </div>
            </div>
          </div>

          <!-- Split Payment + Change Calculator (when editable) -->
          @if (isModalEditable()) {
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <!-- Add Payment Method -->
              <div class="lg:col-span-7 rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
                <div class="text-xs font-bold text-slate-700">Input Metode Pembayaran (Split Payment)</div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div class="sm:col-span-5 flex flex-col gap-1">
                    <label class="text-[11px] font-semibold text-slate-600">Metode Bayar</label>
                    <select
                      class="app-select !h-9 text-xs"
                      [ngModel]="selectedPaymentTypeId()"
                      (ngModelChange)="selectedPaymentTypeId.set(+$event)"
                    >
                      @for (pt of paymentTypes(); track pt.id) {
                        <option [ngValue]="pt.id">{{ pt.name }}</option>
                      }
                    </select>
                  </div>

                  <div class="sm:col-span-4 flex flex-col gap-1">
                    <label class="text-[11px] font-semibold text-slate-600">Nominal (Rp)</label>
                    <input
                      type="number"
                      min="1"
                      [ngModel]="nominalInput()"
                      (ngModelChange)="nominalInput.set(+$event)"
                      (keyup.enter)="addPaymentMethod()"
                      class="app-input !h-9 text-right font-mono font-bold"
                    />
                  </div>

                  <div class="sm:col-span-3">
                    <button
                      type="button"
                      (click)="addPaymentMethod()"
                      [disabled]="modalBusy()"
                      class="btn-brand-gradient !h-9 !py-0 w-full inline-flex items-center justify-center gap-1 text-xs disabled:opacity-50"
                    >
                      <svg lucidePlus [size]="14"></svg>
                      <span>Tambah</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- Kalkulator Kembalian Helper -->
              <div class="lg:col-span-5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-4 space-y-2.5">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                    <svg lucideCalculator [size]="14"></svg>
                    <span>Kalkulator Kembalian</span>
                  </div>
                  <div class="flex gap-1">
                    <button
                      type="button"
                      (click)="cashReceived.set(row.salesOrderGrandTotal)"
                      class="px-2 py-0.5 rounded bg-white border border-emerald-200 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      Pas
                    </button>
                    <button
                      type="button"
                      (click)="cashReceived.set(50000)"
                      class="px-2 py-0.5 rounded bg-white border border-emerald-200 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      50rb
                    </button>
                    <button
                      type="button"
                      (click)="cashReceived.set(100000)"
                      class="px-2 py-0.5 rounded bg-white border border-emerald-200 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      100rb
                    </button>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-2 items-center">
                  <input
                    type="number"
                    min="0"
                    [ngModel]="cashReceived()"
                    (ngModelChange)="cashReceived.set(+$event)"
                    placeholder="Uang diterima..."
                    class="app-input !h-9 text-right font-mono font-bold bg-white"
                  />
                  <div class="text-right">
                    <div class="text-[10px] text-emerald-700 font-semibold">Kembalian</div>
                    <div class="font-mono text-sm font-extrabold text-emerald-800">
                      Rp {{ cashChange() | number: '1.0-0' }}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          }

          <!-- Payment Details List -->
          <div>
            <div class="text-xs font-bold text-slate-700 mb-2">Rincian Pembayaran Masuk</div>
            <div class="overflow-x-auto rounded-xl border border-slate-200/70">
              <table class="app-table">
                <thead>
                  <tr>
                    <th class="w-12 !text-center">No</th>
                    <th>Metode Pembayaran</th>
                    <th>Referensi</th>
                    <th class="w-36 !text-right">Nominal</th>
                    @if (isModalEditable()) {
                      <th class="w-16 !text-center">Del</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (pd of paymentDetails(); track pd.id; let i = $index) {
                    <tr>
                      <td class="text-center text-slate-500">{{ i + 1 }}</td>
                      <td class="font-semibold text-slate-800">{{ pd.paymentType?.name || '-' }}</td>
                      <td class="text-xs text-slate-500">{{ pd.paymentReff || '-' }}</td>
                      <td class="text-right font-mono font-bold text-slate-800">
                        Rp {{ pd.total | number: '1.0-0' }}
                      </td>
                      @if (isModalEditable()) {
                        <td class="text-center">
                          <button
                            type="button"
                            (click)="deletePaymentDetail(pd)"
                            class="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <svg lucideTrash2 [size]="14"></svg>
                          </button>
                        </td>
                      }
                    </tr>
                  } @empty {
                    <tr>
                      <td [attr.colspan]="isModalEditable() ? 5 : 4" class="text-center py-5 text-xs text-slate-400">
                        Belum ada metode pembayaran ditambahkan.
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <!-- Order Line Items Preview -->
          <div>
            <div class="text-xs font-bold text-slate-700 mb-2">
              Daftar Obat ({{ orderDetails().length }} item)
            </div>
            <div class="overflow-x-auto max-h-48 rounded-xl border border-slate-200/70">
              <table class="app-table">
                <thead>
                  <tr>
                    <th>Obat</th>
                    <th class="w-20 !text-center">Qty</th>
                    <th class="w-28 !text-right">Harga</th>
                    <th class="w-16 !text-center">Disc</th>
                    <th class="w-32 !text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  @for (od of orderDetails(); track od.id) {
                    <tr>
                      <td class="text-xs font-semibold text-slate-800">{{ od.product?.name || '-' }}</td>
                      <td class="text-center text-xs font-bold">{{ od.qtyOrder }}</td>
                      <td class="text-right font-mono text-xs">Rp {{ od.price | number: '1.0-0' }}</td>
                      <td class="text-center text-xs">{{ od.disc1 || 0 }}%</td>
                      <td class="text-right font-mono text-xs font-bold">
                        Rp {{ calcOrderLine(od) | number: '1.0-0' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      }

      <div dialogFooter class="flex flex-wrap items-center justify-between gap-2 w-full">
        <div class="flex items-center gap-2">
          @if (activeRow(); as row) {
            @if (row.soStatus === 20 && !activePayment()?.id) {
              <button
                type="button"
                (click)="cancelSalesOrder()"
                [disabled]="modalBusy()"
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
              >
                <svg lucideXCircle [size]="14"></svg>
                <span>Cancel SO</span>
              </button>
            }
            @if (row.soStatus === 50 && activePayment()?.id && activePayment()!.status === 10) {
              <button
                type="button"
                (click)="rejectPayment()"
                [disabled]="modalBusy()"
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
              >
                <svg lucideXCircle [size]="14"></svg>
                <span>Reject Payment</span>
              </button>
            }
          }
        </div>

        <div class="flex items-center gap-2">
          <button type="button" (click)="modalVisible.set(false)" class="btn-secondary-outline">
            Tutup
          </button>

          @if (activeRow()?.paymentStatus === 20) {
            <button
              type="button"
              (click)="printStruk(activeRow()!.salesOrderId)"
              class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs"
            >
              <svg lucidePrinter [size]="14"></svg>
              <span>Cetak Struk</span>
            </button>
          }

          @if (isModalEditable()) {
            <button
              type="button"
              (click)="approvePayment()"
              [disabled]="modalBusy() || !activePayment()?.id || remainingToPay() !== 0"
              class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
            >
              <svg lucideCheckCircle2 [size]="15"></svg>
              <span>Approve & Cetak Struk</span>
            </button>
          }
        </div>
      </div>
    </app-dialog>
  `,
})
export class DirectSalesPaymentComponent implements OnInit {
  private readonly service = inject(DirectSalesPaymentService);
  private readonly paymentService = inject(PaymentService);
  private readonly orderService = inject(SalesOrderService);
  private readonly lookupService = inject(LookupService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<DirectSalesPaymentRow[]>([]);
  readonly loading = signal(false);

  // Filters
  readonly salesOrderNo = signal('');
  readonly paymentNo = signal('');
  readonly startDate = signal(DateApiUtil.toYmd());
  readonly endDate = signal(DateApiUtil.toYmd());
  readonly paymentStatus = signal<number>(0);
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  // Payment types
  readonly paymentTypes = signal<Lookup[]>([]);
  readonly selectedPaymentTypeId = signal<number>(0);

  // Kasir Modal state
  readonly modalVisible = signal(false);
  readonly modalBusy = signal(false);
  readonly activeRow = signal<DirectSalesPaymentRow | null>(null);
  readonly activePayment = signal<Payment | null>(null);
  readonly paymentDetails = signal<PaymentDetail[]>([]);
  readonly orderDetails = signal<SalesOrderDetail[]>([]);
  readonly nominalInput = signal<number>(0);
  readonly cashReceived = signal<number>(0);

  readonly totalPaid = computed(() =>
    this.paymentDetails().reduce((sum, pd) => sum + (Number(pd.total) || 0), 0)
  );
  readonly remainingToPay = computed(() => {
    const row = this.activeRow();
    if (!row) return 0;
    return Math.round((Number(row.salesOrderGrandTotal) || 0) - this.totalPaid());
  });
  readonly cashChange = computed(() => {
    const row = this.activeRow();
    if (!row) return 0;
    return Math.max(0, (Number(this.cashReceived()) || 0) - (Number(row.salesOrderGrandTotal) || 0));
  });
  readonly isModalEditable = computed(() => {
    const row = this.activeRow();
    const pay = this.activePayment();
    if (!row) return false;
    if (row.soStatus === 60 || row.paymentStatus === 20 || row.paymentStatus === 30) return false;
    if (pay && (pay.status === 20 || pay.status === 30)) return false;
    return true;
  });

  ngOnInit(): void {
    this.lookupService
      .findByGroupName('Payment type')
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        const list = res?.contents ?? [];
        this.paymentTypes.set(list);
        if (list.length > 0) this.selectedPaymentTypeId.set(list[0].id);
      });

    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.service
      .filter(
        {
          salesOrderNo: this.salesOrderNo().trim(),
          paymentNo: this.paymentNo().trim(),
          startDate: DateApiUtil.toDirectSalesStart(this.startDate()),
          endDate: DateApiUtil.toDirectSalesEnd(this.endDate()),
          paymentStatus: Number(this.paymentStatus()),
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
    this.salesOrderNo.set('');
    this.paymentNo.set('');
    this.startDate.set(today);
    this.endDate.set(today);
    this.paymentStatus.set(0);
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

  openKasirModal(row: DirectSalesPaymentRow): void {
    this.activeRow.set({ ...row });
    this.activePayment.set(null);
    this.paymentDetails.set([]);
    this.orderDetails.set([]);
    this.nominalInput.set(Math.round(row.salesOrderGrandTotal || 0));
    this.cashReceived.set(0);
    this.modalVisible.set(true);

    forkJoin({
      payment: this.paymentService.findBySalesOrderId(row.salesOrderId).pipe(catchError(() => of(null))),
      soDetails: this.orderService.getDetails(row.salesOrderId, 1, 100).pipe(catchError(() => of(null))),
    }).subscribe(({ payment, soDetails }) => {
      this.orderDetails.set(soDetails?.contents ?? []);
      if (payment && payment.id > 0) {
        this.activePayment.set(payment);
        this.reloadPaymentDetails(payment.id);
      }
    });
  }

  private reloadPaymentDetails(paymentId: number): void {
    this.paymentService.getDetails(paymentId).subscribe({
      next: (res) => {
        const list = res?.contents ?? [];
        this.paymentDetails.set(list);
        const rem = this.remainingToPay();
        this.nominalInput.set(rem > 0 ? rem : 0);
      },
    });
  }

  addPaymentMethod(): void {
    const row = this.activeRow();
    const nominal = Number(this.nominalInput());
    const payTypeId = Number(this.selectedPaymentTypeId());

    if (!row) return;
    if (!payTypeId) {
      this.toast.warning('Metode Bayar Kosong', 'Pilih metode pembayaran terlebih dahulu.');
      return;
    }
    if (isNaN(nominal) || nominal <= 0) {
      this.toast.warning('Nominal Tidak Valid', 'Masukkan nominal pembayaran > 0.');
      return;
    }

    const existingPay = this.activePayment();
    if (!existingPay || existingPay.id === 0) {
      this.modalBusy.set(true);
      this.paymentService
        .saveHeader({
          id: 0,
          customerId: CUSTOMER_CASH_ID,
          isCash: true,
          status: 10,
          totalOrder: 0,
          totalReturn: 0,
          totalPayment: 0,
        })
        .subscribe({
          next: (hdr) => {
            if (hdr?.id) {
              this.activePayment.set({
                id: hdr.id,
                paymentNo: hdr.paymentNo,
                customerId: CUSTOMER_CASH_ID,
                isCash: true,
                status: hdr.status ?? 10,
                totalOrder: row.salesOrderGrandTotal,
                totalReturn: 0,
                totalPayment: 0,
              });
              this.activeRow.update((r) =>
                r
                  ? {
                      ...r,
                      paymentId: hdr.id,
                      paymentNo: hdr.paymentNo,
                      paymentStatus: hdr.status ?? 10,
                      soStatus: 50,
                    }
                  : r
              );

              // Link SO to Payment (sets SO status=50) AND add payment detail
              forkJoin({
                po: this.paymentService.addOrder({
                  id: 0,
                  paymentId: hdr.id,
                  salesOrderId: row.salesOrderId,
                  total: row.salesOrderGrandTotal,
                }),
                pd: this.paymentService.addDetail({
                  id: 0,
                  paymentId: hdr.id,
                  paymentTypeId: payTypeId,
                  paymentReff: 'CASH TRANSACTION',
                  total: nominal,
                }),
              })
                .pipe(finalize(() => this.modalBusy.set(false)))
                .subscribe({
                  next: () => {
                    this.reloadPaymentDetails(hdr.id);
                    this.loadData();
                  },
                });
            } else {
              this.modalBusy.set(false);
              this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat dokumen pembayaran.');
            }
          },
          error: () => this.modalBusy.set(false),
        });
      return;
    }

    this.modalBusy.set(true);
    this.paymentService
      .addDetail({
        id: 0,
        paymentId: existingPay.id,
        paymentTypeId: payTypeId,
        paymentReff: 'CASH TRANSACTION',
        total: nominal,
      })
      .pipe(finalize(() => this.modalBusy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.reloadPaymentDetails(existingPay.id);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menambahkan pembayaran.');
          }
        },
      });
  }

  async deletePaymentDetail(pd: PaymentDetail): Promise<void> {
    const pay = this.activePayment();
    if (!pay) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Metode Pembayaran',
      message: `Hapus pembayaran ${pd.paymentType?.name || ''} sebesar Rp ${pd.total.toLocaleString('id-ID')}?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.paymentService.deleteDetail(pd.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.reloadPaymentDetails(pay.id);
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus metode bayar.');
        }
      },
    });
  }

  async approvePayment(): Promise<void> {
    const row = this.activeRow();
    const pay = this.activePayment();
    if (!row || !pay) return;

    if (this.remainingToPay() !== 0) {
      this.toast.warning(
        'Total Belum Pas',
        `Total pembayaran (Rp ${this.totalPaid().toLocaleString('id-ID')}) harus sama dengan total belanja (Rp ${row.salesOrderGrandTotal.toLocaleString('id-ID')}).`
      );
      return;
    }

    const ok = await this.confirmDialog.confirm({
      title: 'Approve Pembayaran Kasir',
      message: `Konfirmasi pelunasan ${row.salesOrderNo} sebesar Rp ${row.salesOrderGrandTotal.toLocaleString('id-ID')} dan cetak struk?`,
      confirmLabel: 'Ya, Lunasi & Cetak',
      variant: 'primary',
    });
    if (!ok) return;

    this.modalBusy.set(true);
    this.service
      .approve({
        ...row,
        paymentId: pay.id,
        paymentNo: pay.paymentNo,
        paymentStatus: pay.status,
      })
      .pipe(finalize(() => this.modalBusy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Pembayaran Lunas', `Transaksi ${row.salesOrderNo} selesai dibayar.`);
            this.printStruk(row.salesOrderId);
            this.modalVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal Approve', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  async cancelSalesOrder(): Promise<void> {
    const row = this.activeRow();
    if (!row) return;

    const ok = await this.confirmDialog.confirm({
      title: 'Batalkan Sales Order',
      message: `Batalkan (Cancel) transaksi ${row.salesOrderNo}? Stok akan dikembalikan ke gudang.`,
      confirmLabel: 'Ya, Batalkan SO',
      variant: 'danger',
    });
    if (!ok) return;

    this.modalBusy.set(true);
    this.orderService
      .reject({ id: row.salesOrderId, salesOrderNo: row.salesOrderNo })
      .pipe(finalize(() => this.modalBusy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('SO Dibatalkan', `${row.salesOrderNo} berhasil dibatalkan.`);
            this.modalVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal membatalkan SO.');
          }
        },
      });
  }

  async rejectPayment(): Promise<void> {
    const row = this.activeRow();
    const pay = this.activePayment();
    if (!row || !pay) return;

    const ok = await this.confirmDialog.confirm({
      title: 'Reject Pembayaran',
      message: `Batalkan pembayaran ${pay.paymentNo} untuk ${row.salesOrderNo}? Stok akan dikembalikan ke gudang.`,
      confirmLabel: 'Ya, Reject',
      variant: 'danger',
    });
    if (!ok) return;

    this.modalBusy.set(true);
    this.service
      .reject({
        ...row,
        paymentId: pay.id,
        paymentNo: pay.paymentNo,
        paymentStatus: pay.status,
      })
      .pipe(finalize(() => this.modalBusy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Pembayaran Dibatalkan', 'Transaksi dibatalkan dan stok dikembalikan.');
            this.modalVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal membatalkan pembayaran.');
          }
        },
      });
  }

  printStruk(salesOrderId: number): void {
    this.orderService.printInvoice(salesOrderId).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  calcOrderLine(od: SalesOrderDetail): number {
    const gross = (Number(od.price) || 0) * (Number(od.qtyOrder) || 0);
    const after1 = gross - (gross * (Number(od.disc1) || 0)) / 100;
    return Math.round(after1);
  }
}

import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideArrowLeft,
  LucideCheckCircle2,
  LucideCreditCard,
  LucideFileText,
  LucidePlus,
  LucideRotateCcw,
  LucideSave,
  LucideTrash2,
} from '@lucide/angular';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import { Lookup } from '../../admin/lookup/lookup.model';
import { LookupService } from '../../admin/lookup/lookup.service';
import { Customer } from '../../master/master-partner.models';
import { CustomerService } from '../../master/customer/customer.service';
import { SalesOrder } from '../sales-order/sales-order.model';
import { SalesOrderService } from '../sales-order/sales-order.service';
import {
  ReturnSalesOrder,
  SalesOrderReturnService,
} from '../sales-order-return/sales-order-return.service';
import {
  Payment,
  PaymentDetail,
  PaymentOrder,
  PaymentReturn,
  PaymentService,
} from './payment.service';

@Component({
  selector: 'app-payment-edit',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppDialogComponent,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    LucideArrowLeft,
    LucideSave,
    LucideCheckCircle2,
    LucidePlus,
    LucideTrash2,
    LucideFileText,
    LucideRotateCcw,
    LucideCreditCard,
  ],
  template: `
    <div class="space-y-6">
      <!-- Header Card -->
      <section class="app-card p-6">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div class="flex items-center gap-3">
            <button type="button" (click)="backToList()" class="btn-secondary-outline !px-3">
              <svg lucideArrowLeft [size]="15"></svg>
              <span>Kembali</span>
            </button>
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-base font-bold text-slate-800 m-0">
                  {{ paymentId() ? paymentNo() : 'Pelunasan Piutang Baru' }}
                </h2>
                <app-status-badge [status]="status()" />
              </div>
              <p class="text-xs text-slate-400 mt-0.5">
                Alokasi Faktur Sales Order, Potongan Retur, dan Pembayaran Masuk Customer
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            @if (isEditable()) {
              <button type="button" (click)="saveHeader()" [disabled]="busy()" class="btn-secondary-outline">
                <svg lucideSave [size]="15"></svg>
                <span>Simpan Draft</span>
              </button>
            }

            @if (status() === 10 || status() === 1) {
              <button
                type="button"
                (click)="approvePayment()"
                [disabled]="busy() || totalOrder() <= 0 || balanceDiff() !== 0"
                class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
              >
                <svg lucideCheckCircle2 [size]="15"></svg>
                <span>Approve Pelunasan</span>
              </button>
            }
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5">
          <div class="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Pembayaran</label>
              <input
                type="date"
                [ngModel]="paymentDate()"
                (ngModelChange)="paymentDate.set($event)"
                [disabled]="!isEditable()"
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">
                Customer <span class="text-rose-500">*</span>
              </label>
              <select
                class="app-select"
                [ngModel]="customerId()"
                (ngModelChange)="customerId.set(+$event)"
                [disabled]="!isEditable() || hasAllocations()"
              >
                <option [ngValue]="0">-- Pilih Customer --</option>
                @for (c of customers(); track c.id) {
                  <option [ngValue]="c.id">{{ c.name }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label class="text-xs font-semibold text-slate-700">Catatan</label>
              <textarea
                rows="2"
                [ngModel]="note()"
                (ngModelChange)="note.set($event)"
                [disabled]="!isEditable()"
                placeholder="Catatan pelunasan piutang..."
                class="w-full rounded-xl border border-[#dce3ec] p-3 text-xs text-slate-800 outline-none focus:border-[var(--brand-primary)] disabled:bg-slate-50"
              ></textarea>
            </div>
          </div>

          <!-- Reconciliation Summary Box -->
          <div class="lg:col-span-5 rounded-2xl bg-slate-50 border border-slate-200/80 p-5 space-y-2.5 text-xs">
            <div class="flex items-center justify-between text-slate-600">
              <span>Total Faktur SO ({{ paymentOrders().length }})</span>
              <span class="font-mono font-bold text-slate-800">Rp {{ totalOrder() | number: '1.0-0' }}</span>
            </div>
            <div class="flex items-center justify-between text-slate-600">
              <span>Potongan Retur ({{ paymentReturns().length }})</span>
              <span class="font-mono font-bold text-rose-600">- Rp {{ totalReturn() | number: '1.0-0' }}</span>
            </div>
            <div class="pt-2 border-t border-slate-200 flex items-center justify-between text-slate-700 font-bold">
              <span>Tagihan Bersih</span>
              <span class="font-mono text-sm">Rp {{ netReceivable() | number: '1.0-0' }}</span>
            </div>
            <div class="flex items-center justify-between text-slate-600">
              <span>Total Pembayaran Masuk ({{ paymentDetails().length }})</span>
              <span class="font-mono font-bold" style="color: var(--brand-primary)">
                Rp {{ totalPayment() | number: '1.0-0' }}
              </span>
            </div>
            <div
              class="pt-2.5 border-t border-slate-200 flex items-center justify-between"
            >
              <span class="font-bold uppercase tracking-wide text-slate-500">Selisih</span>
              @if (totalOrder() > 0 && balanceDiff() === 0) {
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                  BALANCE (Siap Approve)
                </span>
              } @else {
                <span class="font-mono font-extrabold text-sm text-amber-700">
                  Rp {{ balanceDiff() | number: '1.0-0' }}
                </span>
              }
            </div>
          </div>
        </div>
      </section>

      <!-- 3-Tab Allocation Card -->
      <section class="app-card p-6">
        <!-- Tab Headers -->
        <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 mb-5">
          <button
            type="button"
            (click)="activeTab.set('orders')"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
            [class.bg-slate-900]="activeTab() === 'orders'"
            [class.text-white]="activeTab() === 'orders'"
            [class.bg-slate-100]="activeTab() !== 'orders'"
            [class.text-slate-600]="activeTab() !== 'orders'"
          >
            <svg lucideFileText [size]="14"></svg>
            <span>1. Faktur SO ({{ paymentOrders().length }})</span>
          </button>

          <button
            type="button"
            (click)="activeTab.set('returns')"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
            [class.bg-slate-900]="activeTab() === 'returns'"
            [class.text-white]="activeTab() === 'returns'"
            [class.bg-slate-100]="activeTab() !== 'returns'"
            [class.text-slate-600]="activeTab() !== 'returns'"
          >
            <svg lucideRotateCcw [size]="14"></svg>
            <span>2. Retur Penjualan ({{ paymentReturns().length }})</span>
          </button>

          <button
            type="button"
            (click)="activeTab.set('payments')"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
            [class.bg-slate-900]="activeTab() === 'payments'"
            [class.text-white]="activeTab() === 'payments'"
            [class.bg-slate-100]="activeTab() !== 'payments'"
            [class.text-slate-600]="activeTab() !== 'payments'"
          >
            <svg lucideCreditCard [size]="14"></svg>
            <span>3. Pembayaran Masuk ({{ paymentDetails().length }})</span>
          </button>
        </div>

        <!-- TAB 1: Sales Orders -->
        @if (activeTab() === 'orders') {
          <div class="flex items-center justify-between mb-4">
            <p class="text-xs text-slate-500 m-0">Pilih faktur Sales Order belum lunas milik customer ini.</p>
            @if (isEditable()) {
              <button
                type="button"
                (click)="openOrderPicker()"
                [disabled]="!customerId() || busy()"
                class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
              >
                <svg lucidePlus [size]="15"></svg>
                <span>Tambah Faktur SO</span>
              </button>
            }
          </div>

          <div class="overflow-x-auto rounded-xl border border-slate-200/70">
            <table class="app-table">
              <thead>
                <tr>
                  <th class="w-12 !text-center">No</th>
                  <th>No. Sales Order</th>
                  <th class="w-32">Tanggal SO</th>
                  <th class="w-40 !text-right">Nominal</th>
                  @if (status() === 10 || status() === 1) {
                    <th class="w-16 !text-center">Del</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (po of paymentOrders(); track po.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500">{{ i + 1 }}</td>
                    <td class="font-mono text-xs font-bold" style="color: var(--brand-primary)">
                      {{ po.salesOrder?.salesOrderNo || ('SO#' + po.salesOrderId) }}
                    </td>
                    <td class="text-xs text-slate-600">
                      {{ po.salesOrder?.orderDate ? (po.salesOrder!.orderDate | date: 'dd MMM yyyy') : '-' }}
                    </td>
                    <td class="text-right font-mono font-bold text-slate-800">
                      Rp {{ (po.total || 0) | number: '1.0-0' }}
                    </td>
                    @if (status() === 10 || status() === 1) {
                      <td class="text-center">
                        <button
                          type="button"
                          (click)="deleteOrder(po)"
                          class="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <svg lucideTrash2 [size]="14"></svg>
                        </button>
                      </td>
                    }
                  </tr>
                } @empty {
                  <tr>
                    <td [attr.colspan]="status() === 10 || status() === 1 ? 5 : 4" class="text-center py-8 text-xs text-slate-400">
                      Belum ada faktur SO dialokasikan.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        <!-- TAB 2: Sales Order Returns -->
        @if (activeTab() === 'returns') {
          <div class="flex items-center justify-between mb-4">
            <p class="text-xs text-slate-500 m-0">Opsional: kurangi total tagihan dengan dokumen Retur Penjualan customer.</p>
            @if (isEditable()) {
              <button
                type="button"
                (click)="openReturnPicker()"
                [disabled]="!customerId() || busy()"
                class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
              >
                <svg lucidePlus [size]="15"></svg>
                <span>Tambah Retur</span>
              </button>
            }
          </div>

          <div class="overflow-x-auto rounded-xl border border-slate-200/70">
            <table class="app-table">
              <thead>
                <tr>
                  <th class="w-12 !text-center">No</th>
                  <th>No. Retur</th>
                  <th class="w-32">Tanggal Retur</th>
                  <th class="w-40 !text-right">Nominal Potongan</th>
                  @if (status() === 10 || status() === 1) {
                    <th class="w-16 !text-center">Del</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (pr of paymentReturns(); track pr.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500">{{ i + 1 }}</td>
                    <td class="font-mono text-xs font-bold text-rose-600">
                      {{ pr.salesOrderReturn?.returnNo || ('SR#' + pr.salesOrderReturnId) }}
                    </td>
                    <td class="text-xs text-slate-600">
                      {{ pr.salesOrderReturn?.returnDate ? (pr.salesOrderReturn!.returnDate | date: 'dd MMM yyyy') : '-' }}
                    </td>
                    <td class="text-right font-mono font-bold text-rose-600">
                      - Rp {{ (pr.total || 0) | number: '1.0-0' }}
                    </td>
                    @if (status() === 10 || status() === 1) {
                      <td class="text-center">
                        <button
                          type="button"
                          (click)="deleteReturn(pr)"
                          class="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <svg lucideTrash2 [size]="14"></svg>
                        </button>
                      </td>
                    }
                  </tr>
                } @empty {
                  <tr>
                    <td [attr.colspan]="status() === 10 || status() === 1 ? 5 : 4" class="text-center py-8 text-xs text-slate-400">
                      Tidak ada potongan retur dialokasikan.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        <!-- TAB 3: Payment Details -->
        @if (activeTab() === 'payments') {
          @if (isEditable()) {
            <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-4 mb-5">
              <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div class="md:col-span-3 flex flex-col gap-1">
                  <label class="text-[11px] font-semibold text-slate-600">Metode Pembayaran</label>
                  <select
                    class="app-select !h-9 text-xs"
                    [ngModel]="payTypeId()"
                    (ngModelChange)="payTypeId.set(+$event)"
                  >
                    @for (pt of paymentTypes(); track pt.id) {
                      <option [ngValue]="pt.id">{{ pt.name }}</option>
                    }
                  </select>
                </div>

                <div class="md:col-span-4 flex flex-col gap-1">
                  <label class="text-[11px] font-semibold text-slate-600">No. Referensi / Transfer / Giro</label>
                  <input
                    type="text"
                    [ngModel]="payReff()"
                    (ngModelChange)="payReff.set($event)"
                    placeholder="No. bukti transfer / giro..."
                    class="app-input !h-9"
                  />
                </div>

                <div class="md:col-span-3 flex flex-col gap-1">
                  <div class="flex items-center justify-between">
                    <label class="text-[11px] font-semibold text-slate-600">Nominal (Rp)</label>
                    @if (balanceDiff() > 0) {
                      <button
                        type="button"
                        (click)="payAmount.set(balanceDiff())"
                        class="text-[10px] font-bold hover:underline cursor-pointer"
                        style="color: var(--brand-primary)"
                      >
                        Isi Sisa ({{ balanceDiff() | number: '1.0-0' }})
                      </button>
                    }
                  </div>
                  <input
                    type="number"
                    min="1"
                    [ngModel]="payAmount()"
                    (ngModelChange)="payAmount.set(+$event)"
                    (keyup.enter)="addPaymentDetail()"
                    class="app-input !h-9 text-right font-mono font-bold"
                  />
                </div>

                <div class="md:col-span-2">
                  <button
                    type="button"
                    (click)="addPaymentDetail()"
                    [disabled]="busy() || !customerId()"
                    class="btn-brand-gradient !h-9 !py-0 w-full inline-flex items-center justify-center gap-1.5 text-xs disabled:opacity-40"
                  >
                    <svg lucidePlus [size]="15"></svg>
                    <span>Tambah</span>
                  </button>
                </div>
              </div>
            </div>
          }

          <div class="overflow-x-auto rounded-xl border border-slate-200/70">
            <table class="app-table">
              <thead>
                <tr>
                  <th class="w-12 !text-center">No</th>
                  <th>Metode Pembayaran</th>
                  <th>No. Referensi</th>
                  <th class="w-40 !text-right">Nominal</th>
                  @if (status() === 10 || status() === 1) {
                    <th class="w-16 !text-center">Del</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (pd of paymentDetails(); track pd.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500">{{ i + 1 }}</td>
                    <td class="font-semibold text-slate-800">{{ pd.paymentType?.name || '-' }}</td>
                    <td class="font-mono text-xs text-slate-600">{{ pd.paymentReff || '-' }}</td>
                    <td class="text-right font-mono font-bold text-emerald-700">
                      Rp {{ (pd.total || 0) | number: '1.0-0' }}
                    </td>
                    @if (status() === 10 || status() === 1) {
                      <td class="text-center">
                        <button
                          type="button"
                          (click)="deleteDetail(pd)"
                          class="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <svg lucideTrash2 [size]="14"></svg>
                        </button>
                      </td>
                    }
                  </tr>
                } @empty {
                  <tr>
                    <td [attr.colspan]="status() === 10 || status() === 1 ? 5 : 4" class="text-center py-8 text-xs text-slate-400">
                      Belum ada rincian pembayaran masuk.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>

    <!-- Modal: Pick Unpaid Sales Orders -->
    <app-dialog
      [visible]="orderModalVisible()"
      (visibleChange)="orderModalVisible.set($event)"
      title="Pilih Faktur Sales Order (Belum Lunas)"
      maxWidth="44rem"
    >
      <div class="overflow-x-auto rounded-xl border border-slate-200/70">
        <table class="app-table">
          <thead>
            <tr>
              <th>No. SO</th>
              <th>Tanggal</th>
              <th class="!text-right">Grand Total</th>
              <th class="w-24 !text-center">Pilih</th>
            </tr>
          </thead>
          <tbody>
            @if (loadingEligibleOrders()) {
              <tr><td colspan="4" class="text-center py-6 text-xs text-slate-400">Memuat faktur...</td></tr>
            } @else {
              @for (so of eligibleOrders(); track so.id) {
                <tr>
                  <td class="font-mono text-xs font-bold" style="color: var(--brand-primary)">{{ so.salesOrderNo }}</td>
                  <td class="text-xs text-slate-600">{{ so.orderDate | date: 'dd MMM yyyy' }}</td>
                  <td class="text-right font-mono text-xs font-bold">
                    Rp {{ (so.grandTotal || so.total || 0) | number: '1.0-0' }}
                  </td>
                  <td class="text-center">
                    <button
                      type="button"
                      (click)="allocateOrder(so)"
                      [disabled]="allocatingId() === so.id"
                      class="btn-brand-gradient !px-3 !py-1 text-[11px]"
                    >
                      Pilih
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="text-center py-8 text-xs text-slate-400">Tidak ada faktur belum lunas untuk customer ini.</td></tr>
              }
            }
          </tbody>
        </table>
      </div>
      <app-pagination
        [page]="orderSearchPage()"
        [pageSize]="10"
        [totalItems]="orderSearchTotal()"
        (pageChange)="loadEligibleOrders($event)"
      />
    </app-dialog>

    <!-- Modal: Pick Unpaid Sales Order Returns -->
    <app-dialog
      [visible]="returnModalVisible()"
      (visibleChange)="returnModalVisible.set($event)"
      title="Pilih Retur Penjualan (Belum Dipakai)"
      maxWidth="44rem"
    >
      <div class="overflow-x-auto rounded-xl border border-slate-200/70">
        <table class="app-table">
          <thead>
            <tr>
              <th>No. Retur</th>
              <th>Tanggal</th>
              <th class="!text-right">Grand Total</th>
              <th class="w-24 !text-center">Pilih</th>
            </tr>
          </thead>
          <tbody>
            @if (loadingEligibleReturns()) {
              <tr><td colspan="4" class="text-center py-6 text-xs text-slate-400">Memuat retur...</td></tr>
            } @else {
              @for (ret of eligibleReturns(); track ret.id) {
                <tr>
                  <td class="font-mono text-xs font-bold text-rose-600">{{ ret.returnNo }}</td>
                  <td class="text-xs text-slate-600">{{ ret.returnDate | date: 'dd MMM yyyy' }}</td>
                  <td class="text-right font-mono text-xs font-bold">
                    Rp {{ (ret.grandTotal || ret.total || 0) | number: '1.0-0' }}
                  </td>
                  <td class="text-center">
                    <button
                      type="button"
                      (click)="allocateReturn(ret)"
                      [disabled]="allocatingId() === ret.id"
                      class="btn-brand-gradient !px-3 !py-1 text-[11px]"
                    >
                      Pilih
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="text-center py-8 text-xs text-slate-400">Tidak ada retur tersedia untuk customer ini.</td></tr>
              }
            }
          </tbody>
        </table>
      </div>
      <app-pagination
        [page]="returnSearchPage()"
        [pageSize]="10"
        [totalItems]="returnSearchTotal()"
        (pageChange)="loadEligibleReturns($event)"
      />
    </app-dialog>
  `,
})
export class PaymentEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly service = inject(PaymentService);
  private readonly salesOrderService = inject(SalesOrderService);
  private readonly returnService = inject(SalesOrderReturnService);
  private readonly customerService = inject(CustomerService);
  private readonly lookupService = inject(LookupService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly customers = signal<Customer[]>([]);
  readonly paymentTypes = signal<Lookup[]>([]);
  readonly busy = signal(false);

  // Header
  readonly paymentId = signal<number>(0);
  readonly paymentNo = signal<string>('');
  readonly paymentDate = signal<string>(DateApiUtil.toYmd());
  readonly customerId = signal<number>(0);
  readonly note = signal<string>('');
  readonly status = signal<number>(0);

  // 3 Allocation tabs
  readonly activeTab = signal<'orders' | 'returns' | 'payments'>('orders');
  readonly paymentOrders = signal<PaymentOrder[]>([]);
  readonly paymentReturns = signal<PaymentReturn[]>([]);
  readonly paymentDetails = signal<PaymentDetail[]>([]);

  // Totals
  readonly totalOrder = computed(() =>
    this.paymentOrders().reduce((s, r) => s + (Number(r.total) || 0), 0)
  );
  readonly totalReturn = computed(() =>
    this.paymentReturns().reduce((s, r) => s + (Number(r.total) || 0), 0)
  );
  readonly totalPayment = computed(() =>
    this.paymentDetails().reduce((s, r) => s + (Number(r.total) || 0), 0)
  );
  readonly netReceivable = computed(() => Math.round(this.totalOrder() - this.totalReturn()));
  readonly balanceDiff = computed(() => Math.round(this.netReceivable() - this.totalPayment()));
  readonly isEditable = computed(() => this.status() === 0 || this.status() === 1 || this.status() === 10);
  readonly hasAllocations = computed(
    () =>
      this.paymentOrders().length > 0 ||
      this.paymentReturns().length > 0 ||
      this.paymentDetails().length > 0
  );

  // Add payment detail inputs
  readonly payTypeId = signal<number>(0);
  readonly payReff = signal<string>('');
  readonly payAmount = signal<number>(0);

  // Picker modals
  readonly orderModalVisible = signal(false);
  readonly eligibleOrders = signal<SalesOrder[]>([]);
  readonly orderSearchPage = signal(1);
  readonly orderSearchTotal = signal(0);
  readonly loadingEligibleOrders = signal(false);

  readonly returnModalVisible = signal(false);
  readonly eligibleReturns = signal<ReturnSalesOrder[]>([]);
  readonly returnSearchPage = signal(1);
  readonly returnSearchTotal = signal(0);
  readonly loadingEligibleReturns = signal(false);

  readonly allocatingId = signal<number | null>(null);

  ngOnInit(): void {
    const paramId = Number(this.route.snapshot.paramMap.get('id') || 0);
    forkJoin({
      customers: this.customerService.filter('', 1, 10000).pipe(catchError(() => of(null))),
      paymentTypes: this.lookupService.findByGroupName('Payment type').pipe(catchError(() => of(null))),
    }).subscribe(({ customers, paymentTypes }) => {
      const ptList = paymentTypes?.contents ?? [];
      this.customers.set(customers?.contents ?? []);
      this.paymentTypes.set(ptList);
      if (ptList.length > 0) this.payTypeId.set(ptList[0].id);

      if (paramId > 0) {
        this.loadExisting(paramId);
      }
    });
  }

  private loadExisting(id: number): void {
    forkJoin({
      header: this.service.findById(id),
      orders: this.service.getOrders(id).pipe(catchError(() => of(null))),
      returns: this.service.getReturns(id).pipe(catchError(() => of(null))),
      details: this.service.getDetails(id).pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ header, orders, returns, details }) => {
        this.paymentId.set(header.id);
        this.paymentNo.set(header.paymentNo ?? '');
        this.paymentDate.set(DateApiUtil.parseToYmd(header.paymentDate) || DateApiUtil.toYmd());
        this.customerId.set(header.customerId ?? 0);
        this.note.set(header.note ?? '');
        this.status.set(header.status ?? 10);

        this.paymentOrders.set(orders?.contents ?? []);
        this.paymentReturns.set(returns?.contents ?? []);
        this.paymentDetails.set(details?.contents ?? []);
      },
      error: () => {
        this.toast.error('Gagal', 'Dokumen pelunasan piutang tidak ditemukan.');
        this.backToList();
      },
    });
  }

  private applySaveResult(res: Payment): void {
    const isNew = this.paymentId() === 0 && res.id > 0;
    if (res.id) this.paymentId.set(res.id);
    if (res.paymentNo) this.paymentNo.set(res.paymentNo);
    if (res.status !== undefined) this.status.set(res.status);
    if (isNew) {
      this.location.replaceState(`/main/payment/${res.id}`);
    }
  }

  private buildHeaderPayload(): Partial<Payment> {
    return {
      id: this.paymentId(),
      paymentNo: this.paymentNo(),
      paymentDate: this.paymentDate(),
      customerId: Number(this.customerId()),
      isCash: false,
      note: this.note().trim(),
      totalOrder: this.totalOrder(),
      totalReturn: this.totalReturn(),
      totalPayment: this.totalPayment(),
      status: this.status() || 10,
    };
  }

  private ensureHeaderSaved(onReady: () => void): void {
    if (!this.customerId()) {
      this.toast.warning('Customer Kosong', 'Pilih Customer terlebih dahulu.');
      return;
    }
    if (this.paymentId() > 0) {
      onReady();
      return;
    }
    this.busy.set(true);
    this.service
      .saveHeader(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (hdr) => {
          if (hdr?.id) {
            this.applySaveResult(hdr);
            onReady();
          } else {
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat draft pelunasan.');
          }
        },
      });
  }

  saveHeader(): void {
    if (!this.customerId()) {
      this.toast.warning('Customer Kosong', 'Pilih Customer terlebih dahulu.');
      return;
    }
    this.busy.set(true);
    this.service
      .saveHeader(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00' || res?.id) {
            this.applySaveResult(res);
            this.toast.success('Draft Tersimpan', `Pelunasan ${res.paymentNo || ''} tersimpan.`);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan header.');
          }
        },
      });
  }

  // --- Tab 1: Orders ---
  openOrderPicker(): void {
    this.ensureHeaderSaved(() => {
      this.orderModalVisible.set(true);
      this.loadEligibleOrders(1);
    });
  }

  loadEligibleOrders(page = 1): void {
    this.loadingEligibleOrders.set(true);
    this.salesOrderService
      .filterForPayment(Number(this.customerId()), page, 10)
      .pipe(finalize(() => this.loadingEligibleOrders.set(false)))
      .subscribe({
        next: (res) => {
          this.eligibleOrders.set(res?.contents ?? []);
          this.orderSearchTotal.set(res?.totalRow ?? 0);
          this.orderSearchPage.set(page);
        },
        error: () => this.eligibleOrders.set([]),
      });
  }

  allocateOrder(so: SalesOrder): void {
    this.allocatingId.set(so.id);
    this.service
      .addOrder({
        id: 0,
        paymentId: this.paymentId(),
        salesOrderId: so.id,
        total: so.grandTotal || so.total || 0,
      })
      .pipe(finalize(() => this.allocatingId.set(null)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Faktur Ditambahkan', `${so.salesOrderNo} dialokasikan.`);
            this.reloadAllAllocations();
            this.loadEligibleOrders(this.orderSearchPage());
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menambah faktur.');
          }
        },
      });
  }

  async deleteOrder(po: PaymentOrder): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Lepas Faktur SO',
      message: `Lepaskan "${po.salesOrder?.salesOrderNo || '#' + po.salesOrderId}" dari pelunasan ini?`,
      confirmLabel: 'Ya, Lepas',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.deleteOrder(po.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.reloadAllAllocations();
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal melepas faktur.');
        }
      },
    });
  }

  // --- Tab 2: Returns ---
  openReturnPicker(): void {
    this.ensureHeaderSaved(() => {
      this.returnModalVisible.set(true);
      this.loadEligibleReturns(1);
    });
  }

  loadEligibleReturns(page = 1): void {
    this.loadingEligibleReturns.set(true);
    this.returnService
      .filterForPayment(Number(this.customerId()), page, 10)
      .pipe(finalize(() => this.loadingEligibleReturns.set(false)))
      .subscribe({
        next: (res) => {
          this.eligibleReturns.set(res?.contents ?? []);
          this.returnSearchTotal.set(res?.totalRow ?? 0);
          this.returnSearchPage.set(page);
        },
        error: () => this.eligibleReturns.set([]),
      });
  }

  allocateReturn(ret: ReturnSalesOrder): void {
    this.allocatingId.set(ret.id);
    this.service
      .addReturn({
        id: 0,
        paymentId: this.paymentId(),
        salesOrderReturnId: ret.id,
        total: ret.grandTotal || ret.total || 0,
      })
      .pipe(finalize(() => this.allocatingId.set(null)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Retur Ditambahkan', `${ret.returnNo} dialokasikan.`);
            this.reloadAllAllocations();
            this.loadEligibleReturns(this.returnSearchPage());
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menambah retur.');
          }
        },
      });
  }

  async deleteReturn(pr: PaymentReturn): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Lepas Retur Penjualan',
      message: `Lepaskan "${pr.salesOrderReturn?.returnNo || '#' + pr.salesOrderReturnId}" dari pelunasan ini?`,
      confirmLabel: 'Ya, Lepas',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.deleteReturn(pr.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.reloadAllAllocations();
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal melepas retur.');
        }
      },
    });
  }

  // --- Tab 3: Payment Details ---
  addPaymentDetail(): void {
    const typeId = Number(this.payTypeId());
    const amount = Number(this.payAmount());
    if (!typeId || isNaN(amount) || amount <= 0) {
      this.toast.warning('Input Tidak Valid', 'Pilih metode pembayaran dan masukkan nominal > 0.');
      return;
    }

    this.ensureHeaderSaved(() => {
      this.busy.set(true);
      this.service
        .addDetail({
          id: 0,
          paymentId: this.paymentId(),
          paymentTypeId: typeId,
          paymentReff: this.payReff().trim() || 'PAYMENT',
          total: amount,
        })
        .pipe(finalize(() => this.busy.set(false)))
        .subscribe({
          next: (res) => {
            if (res?.errCode === '00') {
              this.payReff.set('');
              this.payAmount.set(0);
              this.reloadAllAllocations();
            } else {
              this.toast.error('Gagal', res?.errDesc || 'Gagal menambahkan pembayaran.');
            }
          },
        });
    });
  }

  async deleteDetail(pd: PaymentDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Rincian Pembayaran',
      message: `Hapus pembayaran ${pd.paymentType?.name || ''} sebesar Rp ${pd.total.toLocaleString('id-ID')}?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.deleteDetail(pd.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.reloadAllAllocations();
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus pembayaran.');
        }
      },
    });
  }

  private reloadAllAllocations(): void {
    const id = this.paymentId();
    if (!id) return;
    forkJoin({
      orders: this.service.getOrders(id).pipe(catchError(() => of(null))),
      returns: this.service.getReturns(id).pipe(catchError(() => of(null))),
      details: this.service.getDetails(id).pipe(catchError(() => of(null))),
    }).subscribe(({ orders, returns, details }) => {
      this.paymentOrders.set(orders?.contents ?? []);
      this.paymentReturns.set(returns?.contents ?? []);
      this.paymentDetails.set(details?.contents ?? []);
    });
  }

  async approvePayment(): Promise<void> {
    if (!this.paymentId() || this.totalOrder() <= 0) {
      this.toast.warning('Faktur Kosong', 'Alokasikan minimal 1 Faktur Sales Order.');
      return;
    }
    if (this.balanceDiff() !== 0) {
      this.toast.warning(
        'Belum Balance',
        'Total Pembayaran Masuk harus sama persis dengan Tagihan Bersih (Total Faktur - Retur).'
      );
      return;
    }

    const ok = await this.confirmDialog.confirm({
      title: 'Approve Pelunasan Piutang',
      message: `Approve pelunasan ${this.paymentNo()} sebesar Rp ${this.totalPayment().toLocaleString('id-ID')}?`,
      confirmLabel: 'Ya, Approve',
      variant: 'primary',
    });
    if (!ok) return;

    this.busy.set(true);
    this.service
      .approve(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Pelunasan Approved', `Dokumen ${this.paymentNo()} selesai diproses.`);
            this.loadExisting(this.paymentId());
          } else {
            this.toast.error('Gagal Approve', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  backToList(): void {
    this.router.navigate(['/main/payment']);
  }
}

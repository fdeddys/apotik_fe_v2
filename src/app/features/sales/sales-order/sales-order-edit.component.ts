import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideArrowLeft,
  LucideCheck,
  LucideCheckCircle2,
  LucidePlus,
  LucidePrinter,
  LucideSave,
  LucideTrash2,
  LucideXCircle,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { AppConfigService } from '../../../core/config/app-config.service';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { FileDownloadUtil } from '../../../core/api/file-download.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import { AppProductAutocompleteComponent } from '../../../shared/ui/product-autocomplete/app-product-autocomplete.component';
import { Salesman, Warehouse } from '../../master/master-basic.models';
import { WarehouseService } from '../../master/warehouse/warehouse.service';
import { SalesmanService } from '../../master/salesman/salesman.service';
import { Customer, Pelanggan } from '../../master/master-partner.models';
import { CustomerService } from '../../master/customer/customer.service';
import { PelangganService } from '../../master/pelanggan/pelanggan.service';
import { Product } from '../../master/product/product.model';
import { StockService } from '../../inventory/stock/stock.service';
import { CUSTOMER_CASH_ID, SalesOrder, SalesOrderDetail } from './sales-order.model';
import { SalesOrderService } from './sales-order.service';

@Component({
  selector: 'app-sales-order-edit',
  standalone: true,
  imports: [
    DecimalPipe,
    FormsModule,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    AppProductAutocompleteComponent,
    LucideArrowLeft,
    LucideSave,
    LucideCheckCircle2,
    LucideXCircle,
    LucidePrinter,
    LucidePlus,
    LucideTrash2,
    LucideCheck,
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
                  {{ orderId() ? orderNo() : (isCash() ? 'Direct Sales (POS) Baru' : 'Sales Order Baru') }}
                </h2>
                <span
                  class="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                  [class.bg-emerald-100]="isCash()"
                  [class.text-emerald-800]="isCash()"
                  [class.bg-sky-100]="!isCash()"
                  [class.text-sky-800]="!isCash()"
                >
                  {{ isCash() ? 'TUNAI' : 'KREDIT' }}
                </span>
                <app-status-badge [status]="status()" />
              </div>
              <p class="text-xs text-slate-400 mt-0.5">
                {{ orderId() ? 'ID Dokumen #' + orderId() : 'Tambahkan item obat lalu Approve untuk memotong stok' }}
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
                (click)="approveOrder()"
                [disabled]="busy() || detailTotal() === 0"
                class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
              >
                <svg lucideCheckCircle2 [size]="15"></svg>
                <span>Approve {{ isCash() ? '& Kirim ke Kasir' : 'Sales Order' }}</span>
              </button>
              <button
                type="button"
                (click)="rejectOrder()"
                [disabled]="busy()"
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
              >
                <svg lucideXCircle [size]="14"></svg>
                <span>Cancel</span>
              </button>
            }

            @if (status() === 20 || status() === 40 || status() === 50) {
              <button type="button" (click)="printInvoice()" class="btn-secondary-outline">
                <svg lucidePrinter [size]="14"></svg>
                <span>{{ isCash() ? 'Print Struk' : 'Print Invoice' }}</span>
              </button>
              @if (!isCash()) {
                <button type="button" (click)="printSo()" class="btn-secondary-outline">
                  <svg lucidePrinter [size]="14"></svg>
                  <span>Print SO</span>
                </button>
              }
            }
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5">
          <div class="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Transaksi</label>
              <input
                type="date"
                [ngModel]="orderDate()"
                (ngModelChange)="orderDate.set($event)"
                [disabled]="!isEditable()"
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">
                Gudang Keluar (OUT) <span class="text-rose-500">*</span>
              </label>
              <select
                class="app-select"
                [ngModel]="warehouseId()"
                (ngModelChange)="warehouseId.set(+$event); refreshSelectedProductStock()"
                [disabled]="!isEditable()"
              >
                @for (wh of warehouses(); track wh.id) {
                  <option [ngValue]="wh.id">{{ wh.name }}</option>
                }
              </select>
            </div>

            @if (!isCash()) {
              <div class="flex flex-col gap-1.5">
                <label class="text-xs font-semibold text-slate-700">
                  Customer Kredit <span class="text-rose-500">*</span>
                </label>
                <select
                  class="app-select"
                  [ngModel]="customerId()"
                  (ngModelChange)="customerId.set(+$event)"
                  [disabled]="!isEditable()"
                >
                  <option [ngValue]="0">-- Pilih Customer --</option>
                  @for (c of customers(); track c.id) {
                    <option [ngValue]="c.id">{{ c.name }}</option>
                  }
                </select>
              </div>

              <div class="flex flex-col gap-1.5">
                <label class="text-xs font-semibold text-slate-700">Salesman</label>
                <select
                  class="app-select"
                  [ngModel]="salesmanId()"
                  (ngModelChange)="salesmanId.set(+$event)"
                  [disabled]="!isEditable()"
                >
                  <option [ngValue]="0">-- Pilih Salesman --</option>
                  @for (sm of salesmans(); track sm.id) {
                    <option [ngValue]="sm.id">{{ sm.name }}</option>
                  }
                </select>
              </div>
            }

            <div class="flex flex-col gap-1.5" [class.sm:col-span-2]="isCash()">
              <label class="text-xs font-semibold text-slate-700">Pelanggan / Pasien (Opsional)</label>
              <select
                class="app-select"
                [ngModel]="pelangganId()"
                (ngModelChange)="pelangganId.set(+$event)"
                [disabled]="!isEditable()"
              >
                <option [ngValue]="0">-- Pelanggan Umum --</option>
                @for (p of pelanggans(); track p.id) {
                  <option [ngValue]="p.id">{{ p.nama }}{{ p.noHp ? ' (' + p.noHp + ')' : '' }}</option>
                }
              </select>
            </div>

            @if (!isCash()) {
              <div class="flex flex-col gap-1.5">
                <label class="text-xs font-semibold text-slate-700">Term of Payment (TOP / Hari)</label>
                <input
                  type="number"
                  min="0"
                  [ngModel]="top()"
                  (ngModelChange)="top.set(+$event)"
                  [disabled]="!isEditable()"
                  class="app-input"
                />
              </div>
            }

            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label class="text-xs font-semibold text-slate-700">Catatan / Resep</label>
              <textarea
                rows="2"
                [ngModel]="note()"
                (ngModelChange)="note.set($event)"
                [disabled]="!isEditable()"
                placeholder="Catatan tambahan / nama dokter / keterangan..."
                class="w-full rounded-xl border border-[#dce3ec] p-3 text-xs text-slate-800 outline-none focus:border-[var(--brand-primary)] disabled:bg-slate-50"
              ></textarea>
            </div>
          </div>

          <!-- Summary Box -->
          <div class="lg:col-span-4 rounded-2xl bg-slate-50 border border-slate-200/80 p-5 flex flex-col justify-between space-y-3">
            <div class="space-y-2.5 text-xs">
              <div class="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span class="font-bold text-slate-800">Rp {{ total() | number: '1.0-0' }}</span>
              </div>

              <div class="flex items-center justify-between text-slate-600">
                <label class="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    [checked]="isTax()"
                    [disabled]="!isEditable()"
                    (change)="isTax.set(!isTax())"
                    class="w-4 h-4 rounded accent-[var(--brand-primary)] cursor-pointer"
                  />
                  <span>PPN ({{ taxPercent() }}%)</span>
                </label>
                <span class="font-bold text-slate-800">Rp {{ taxAmount() | number: '1.0-0' }}</span>
              </div>
            </div>

            <div class="pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="text-xs font-bold uppercase tracking-wide text-slate-500">Grand Total</span>
              <span class="text-xl font-extrabold" style="color: var(--brand-primary)">
                Rp {{ grandTotal() | number: '1.0-0' }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- Detail Items Card -->
      <section class="app-card p-6">
        <h3 class="text-sm font-bold text-slate-800 mb-4">Keranjang / Daftar Item Obat</h3>

        @if (isEditable()) {
          <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-4 mb-5">
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div class="md:col-span-4 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Cari Produk / Obat</label>
                <app-product-autocomplete
                  #productPicker
                  placeholder="Ketik min 2 huruf nama obat..."
                  (productSelected)="onProductPicked($event)"
                />
              </div>

              <div class="md:col-span-1 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600 text-center">Stok</label>
                <input
                  type="text"
                  [value]="stockDisplay()"
                  disabled
                  class="app-input !h-9 text-center font-mono text-xs font-bold"
                  [class.!text-rose-600]="warehouseStockQty() !== null && warehouseStockQty()! <= 0"
                />
              </div>

              <div class="md:col-span-2 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Harga Jual</label>
                <input
                  type="number"
                  min="0"
                  [ngModel]="priceAdded()"
                  (ngModelChange)="priceAdded.set(+$event)"
                  (keyup.enter)="addItem()"
                  class="app-input !h-9 text-right font-mono font-semibold"
                />
              </div>

              <div class="md:col-span-1 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600 text-center">Qty</label>
                <input
                  type="number"
                  min="1"
                  [ngModel]="qtyAdded()"
                  (ngModelChange)="qtyAdded.set(+$event)"
                  (keyup.enter)="addItem()"
                  class="app-input !h-9 text-center font-bold"
                />
              </div>

              <div class="md:col-span-1 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600 text-center">Disc %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  [ngModel]="discAdded()"
                  (ngModelChange)="discAdded.set(+$event)"
                  (keyup.enter)="addItem()"
                  class="app-input !h-9 text-center"
                />
              </div>

              <div class="md:col-span-3 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-500 text-right">
                  Sub: Rp {{ previewLineTotal() | number: '1.0-0' }}
                </label>
                <button
                  type="button"
                  (click)="addItem()"
                  [disabled]="addingItem() || !selectedProduct()"
                  class="btn-brand-gradient !h-9 !py-0 w-full inline-flex items-center justify-center gap-1.5 text-xs disabled:opacity-40"
                >
                  <svg lucidePlus [size]="15"></svg>
                  <span>{{ addingItem() ? '...' : 'Tambah' }}</span>
                </button>
              </div>
            </div>
          </div>
        }

        <div class="overflow-x-auto rounded-xl border border-slate-200/70">
          <table class="app-table min-w-[54rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                @if (status() === 10 || status() === 1) {
                  <th class="w-14 !text-center">Del</th>
                }
                <th>Produk / Obat</th>
                <th class="w-32 !text-right">Harga Jual</th>
                <th class="w-36 !text-center">Qty</th>
                <th class="w-24">Satuan</th>
                <th class="w-20 !text-center">Disc %</th>
                <th class="w-36 !text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              @for (d of details(); track d.id; let i = $index) {
                <tr>
                  <td class="text-center text-slate-500 font-medium">
                    {{ (detailPage() - 1) * detailPageSize + i + 1 }}
                  </td>
                  @if (status() === 10 || status() === 1) {
                    <td class="text-center">
                      <button
                        type="button"
                        (click)="deleteDetail(d)"
                        class="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Hapus item"
                      >
                        <svg lucideTrash2 [size]="14"></svg>
                      </button>
                    </td>
                  }
                  <td>
                    <div class="font-semibold text-slate-800">{{ d.product?.name || '-' }}</div>
                    <div class="text-[11px] text-slate-400 font-mono">{{ d.product?.code || '' }}</div>
                  </td>
                  <td class="text-right font-mono text-xs text-slate-700">
                    Rp {{ (d.price || 0) | number: '1.0-0' }}
                  </td>
                  <td class="text-center">
                    @if (status() === 10 || status() === 1) {
                      <div class="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          [(ngModel)]="d.qtyOrder"
                          (keyup.enter)="saveInlineQty(d)"
                          class="app-input !h-8 !w-20 !px-2 text-center font-mono text-xs font-bold"
                        />
                        <button
                          type="button"
                          (click)="saveInlineQty(d)"
                          class="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          title="Simpan Qty"
                        >
                          <svg lucideCheck [size]="13"></svg>
                        </button>
                      </div>
                    } @else {
                      <span class="font-mono font-bold text-slate-800">{{ d.qtyOrder | number: '1.0-0' }}</span>
                    }
                  </td>
                  <td class="text-xs text-slate-600">{{ d.uom?.name || d.product?.smallUom?.name || '-' }}</td>
                  <td class="text-center text-xs text-slate-600">{{ d.disc1 || 0 }}%</td>
                  <td class="text-right font-mono font-bold text-slate-800">
                    Rp {{ getLineTotal(d) | number: '1.0-0' }}
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="status() === 10 || status() === 1 ? 8 : 7" class="text-center py-10 text-slate-400">
                    Belum ada item obat. Cari produk di atas untuk menambahkan ke transaksi.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [page]="detailPage()"
          [pageSize]="detailPageSize"
          [totalItems]="detailTotal()"
          (pageChange)="reloadDetailsAndTotal($event)"
        />
      </section>
    </div>
  `,
})
export class SalesOrderEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly service = inject(SalesOrderService);
  private readonly warehouseService = inject(WarehouseService);
  private readonly customerService = inject(CustomerService);
  private readonly pelangganService = inject(PelangganService);
  private readonly salesmanService = inject(SalesmanService);
  private readonly stockService = inject(StockService);
  private readonly appConfig = inject(AppConfigService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly productPicker = viewChild<AppProductAutocompleteComponent>('productPicker');

  readonly isCash = signal(false);
  readonly routeBase = computed(() => (this.isCash() ? '/main/direct-sales' : '/main/sales-order'));

  readonly warehouses = signal<Warehouse[]>([]);
  readonly customers = signal<Customer[]>([]);
  readonly pelanggans = signal<Pelanggan[]>([]);
  readonly salesmans = signal<Salesman[]>([]);
  readonly busy = signal(false);

  // Header fields
  readonly orderId = signal<number>(0);
  readonly orderNo = signal<string>('');
  readonly orderDate = signal<string>(DateApiUtil.toYmd());
  readonly warehouseId = signal<number>(0);
  readonly customerId = signal<number>(0);
  readonly pelangganId = signal<number>(0);
  readonly salesmanId = signal<number>(0);
  readonly top = signal<number>(0);
  readonly note = signal<string>('');
  readonly isTax = signal<boolean>(false);
  readonly total = signal<number>(0);
  readonly status = signal<number>(0);

  readonly taxPercent = computed(() => this.appConfig.taxPercent());
  readonly taxAmount = computed(() =>
    this.isTax() ? Math.round((this.total() * this.taxPercent()) / 100) : 0
  );
  readonly grandTotal = computed(() => this.total() + this.taxAmount());
  readonly isEditable = computed(() => this.status() === 0 || this.status() === 1 || this.status() === 10);

  // Add item bar
  readonly selectedProduct = signal<Product | null>(null);
  readonly warehouseStockQty = signal<number | null>(null);
  readonly priceAdded = signal<number>(0);
  readonly qtyAdded = signal<number>(1);
  readonly discAdded = signal<number>(0);
  readonly addingItem = signal(false);

  readonly stockDisplay = computed(() => {
    if (!this.selectedProduct()) return '-';
    const q = this.warehouseStockQty();
    return q === null ? '...' : String(q);
  });

  readonly previewLineTotal = computed(() => {
    const gross = (Number(this.priceAdded()) || 0) * (Number(this.qtyAdded()) || 0);
    const disc = Number(this.discAdded()) || 0;
    return Math.max(0, Math.round(gross - (gross * disc) / 100));
  });

  // Details
  readonly details = signal<SalesOrderDetail[]>([]);
  readonly detailPage = signal(1);
  readonly detailPageSize = APP_DEFAULTS.pageSize;
  readonly detailTotal = signal(0);

  ngOnInit(): void {
    const cashMode = Boolean(this.route.snapshot.data['cash']);
    const paramId = Number(this.route.snapshot.paramMap.get('id') || 0);
    this.isCash.set(cashMode);

    forkJoin({
      warehouses: this.warehouseService.getWarehouseOut().pipe(catchError(() => of(null))),
      customers: cashMode
        ? of(null)
        : this.customerService.filter('', 1, 10000).pipe(catchError(() => of(null))),
      pelanggans: this.pelangganService.filter('', 1, 10000).pipe(catchError(() => of(null))),
      salesmans: cashMode
        ? of(null)
        : this.salesmanService.getAll().pipe(catchError(() => of(null))),
    }).subscribe(({ warehouses, customers, pelanggans, salesmans }) => {
      const whList = warehouses?.contents ?? [];
      const pelList = pelanggans?.contents ?? [];
      this.warehouses.set(whList);
      this.customers.set(customers?.contents ?? []);
      this.pelanggans.set(pelList);
      this.salesmans.set(salesmans?.contents ?? []);

      if (paramId > 0) {
        this.loadExisting(paramId);
      } else {
        this.warehouseId.set(whList[0]?.id ?? 0);
        this.customerId.set(cashMode ? CUSTOMER_CASH_ID : 0);
        const cashPelanggan =
          pelList.find((p) => p.nama?.trim().toUpperCase() === 'CASH') ??
          pelList.find((p) => p.id === 1);
        this.pelangganId.set(cashPelanggan?.id ?? 0);
      }
    });
  }

  private loadExisting(id: number): void {
    forkJoin({
      header: this.service.findById(id),
      details: this.service.getDetails(id, 1, this.detailPageSize),
      totalVal: this.service.getTotal(id).pipe(catchError(() => of(0))),
    }).subscribe({
      next: ({ header, details, totalVal }) => {
        this.applyHeader(header);
        if (header.status === 10 || header.status === 0) {
          this.total.set(Number(totalVal) || Number(header.total) || 0);
        }
        this.details.set(details?.contents ?? []);
        this.detailTotal.set(details?.totalRow ?? 0);
        this.detailPage.set(1);
      },
      error: () => {
        this.toast.error('Gagal', 'Dokumen penjualan tidak ditemukan.');
        this.backToList();
      },
    });
  }

  private applyHeader(so: SalesOrder): void {
    this.orderId.set(so.id);
    this.orderNo.set(so.salesOrderNo ?? '');
    this.orderDate.set(DateApiUtil.parseToYmd(so.orderDate) || DateApiUtil.toYmd());
    this.warehouseId.set(so.warehouseId || this.warehouses()[0]?.id || 0);
    this.customerId.set(so.customerId || (this.isCash() ? CUSTOMER_CASH_ID : 0));
    this.pelangganId.set(so.pelangganId ?? 0);
    this.salesmanId.set(so.salesmanId ?? 0);
    this.top.set(so.top ?? 0);
    this.note.set(so.note ?? '');
    this.isTax.set(Number(so.tax) > 0);
    this.total.set(Number(so.total) || 0);
    this.status.set(so.status ?? 10);
  }

  private applySaveResult(res: SalesOrder): void {
    const isNew = this.orderId() === 0 && res.id > 0;
    if (res.id) this.orderId.set(res.id);
    if (res.salesOrderNo) this.orderNo.set(res.salesOrderNo);
    if (res.status !== undefined) this.status.set(res.status);
    if (isNew) {
      this.location.replaceState(`${this.routeBase()}/${res.id}`);
    }
  }

  private validateHeader(): boolean {
    if (!this.warehouseId()) {
      this.toast.warning('Gudang Belum Dipilih', 'Pilih Gudang Keluar terlebih dahulu.');
      return false;
    }
    if (!this.isCash() && !this.customerId()) {
      this.toast.warning('Customer Belum Dipilih', 'Pilih Customer untuk penjualan kredit.');
      return false;
    }
    return true;
  }

  private buildHeaderPayload(): Partial<SalesOrder> {
    return {
      id: this.orderId(),
      salesOrderNo: this.orderNo(),
      orderDate: DateApiUtil.toIsoWib(this.orderDate()),
      warehouseId: Number(this.warehouseId()),
      customerId: this.isCash() ? CUSTOMER_CASH_ID : Number(this.customerId()),
      pelangganId: Number(this.pelangganId()) || 0,
      salesmanId: Number(this.salesmanId()) || 0,
      top: Number(this.top()) || 0,
      note: this.note().trim(),
      tax: this.isTax() ? this.taxPercent() : 0,
      total: this.total(),
      grandTotal: this.grandTotal(),
      isCash: this.isCash(),
      status: this.status() || 10,
    };
  }

  saveHeader(): void {
    if (!this.validateHeader()) return;

    this.busy.set(true);
    this.service
      .saveHeader(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00' || res?.id) {
            this.applySaveResult(res);
            this.toast.success('Draft Tersimpan', `Dokumen ${res.salesOrderNo || ''} tersimpan.`);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan header.');
          }
        },
      });
  }

  onProductPicked(prod: Product | null): void {
    this.selectedProduct.set(prod);
    if (!prod) {
      this.priceAdded.set(0);
      this.warehouseStockQty.set(null);
      return;
    }

    // Standard sell price calculation matching apotik_fe
    const sellPrice =
      prod.sellPriceType === 0
        ? Number(prod.sellPrice) || 0
        : Math.round((Number(prod.hpp) || 0) + ((Number(prod.hpp) || 0) * (Number(prod.sellPrice) || 0)) / 100);

    this.priceAdded.set(sellPrice);
    this.qtyAdded.set(1);
    this.discAdded.set(0);
    this.refreshSelectedProductStock();
  }

  refreshSelectedProductStock(): void {
    const prod = this.selectedProduct();
    const whId = this.warehouseId();
    if (!prod || !whId) {
      this.warehouseStockQty.set(null);
      return;
    }
    this.warehouseStockQty.set(null);
    this.stockService.getByProductId(prod.id, 1, 50).subscribe({
      next: (res) => {
        const match = (res?.contents ?? []).find((s) => s.warehouseId === whId);
        this.warehouseStockQty.set(match ? Number(match.qty) : 0);
      },
      error: () => this.warehouseStockQty.set(0),
    });
  }

  addItem(): void {
    const prod = this.selectedProduct();
    const qty = Number(this.qtyAdded());
    const price = Number(this.priceAdded());
    const disc1 = Number(this.discAdded()) || 0;

    if (!prod) {
      this.toast.warning('Produk Belum Dipilih', 'Pilih produk terlebih dahulu.');
      return;
    }
    if (isNaN(qty) || qty <= 0 || isNaN(price) || price < 0 || disc1 < 0 || disc1 > 100) {
      this.toast.warning('Input Tidak Valid', 'Pastikan Qty > 0, Harga >= 0, dan Diskon 0–100%.');
      return;
    }

    if (this.orderId() === 0) {
      if (!this.validateHeader()) return;
      this.addingItem.set(true);
      this.service.saveHeader(this.buildHeaderPayload()).subscribe({
        next: (hdr) => {
          if (hdr?.id) {
            this.applySaveResult(hdr);
            this.submitDetail(prod, qty, price, disc1);
          } else {
            this.addingItem.set(false);
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat draft penjualan.');
          }
        },
        error: () => this.addingItem.set(false),
      });
      return;
    }

    this.addingItem.set(true);
    this.submitDetail(prod, qty, price, disc1);
  }

  private submitDetail(prod: Product, qtyOrder: number, price: number, disc1: number): void {
    this.service
      .addDetail({
        id: 0,
        salesOrderId: this.orderId(),
        productId: prod.id,
        qtyOrder,
        qtyPicking: 0,
        qtyReceive: 0,
        price,
        disc1,
        disc2: 0,
        hpp: Number(prod.hpp) || 0,
        uomId: prod.smallUomId,
      })
      .pipe(finalize(() => this.addingItem.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.productPicker()?.clear(true);
            this.warehouseStockQty.set(null);
            this.qtyAdded.set(1);
            this.discAdded.set(0);
            this.reloadDetailsAndTotal(1);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menambah item.');
          }
        },
      });
  }

  saveInlineQty(d: SalesOrderDetail): void {
    const qty = Number(d.qtyOrder);
    if (isNaN(qty) || qty <= 0) {
      this.toast.warning('Qty Tidak Valid', 'Qty minimal 1.');
      return;
    }
    this.service.updateQtyOrder(d.id, qty).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Qty Diperbarui', `Qty ${d.product?.name || ''} disimpan.`);
          this.reloadDetailsAndTotal();
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal mengubah qty.');
        }
      },
    });
  }

  reloadDetailsAndTotal(page = this.detailPage()): void {
    const id = this.orderId();
    if (!id) return;
    forkJoin({
      totalVal: this.service.getTotal(id).pipe(catchError(() => of(0))),
      details: this.service.getDetails(id, page, this.detailPageSize),
    }).subscribe({
      next: ({ totalVal, details }) => {
        this.total.set(Number(totalVal) || 0);
        this.details.set(details?.contents ?? []);
        this.detailTotal.set(details?.totalRow ?? 0);
        this.detailPage.set(page);
      },
    });
  }

  async deleteDetail(d: SalesOrderDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Item',
      message: `Hapus "${d.product?.name}" dari transaksi ini?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.deleteDetail(d.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Item Dihapus', 'Item dihapus dari keranjang.');
          this.reloadDetailsAndTotal(1);
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus item.');
        }
      },
    });
  }

  async approveOrder(): Promise<void> {
    if (!this.validateHeader() || !this.orderId() || this.detailTotal() === 0) return;

    const ok = await this.confirmDialog.confirm({
      title: this.isCash() ? 'Approve Direct Sales' : 'Approve Sales Order',
      message: `Approve ${this.orderNo()} senilai Rp ${Math.round(this.grandTotal()).toLocaleString('id-ID')}? Stok gudang akan langsung dipotong.`,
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
            this.toast.success(
              'Berhasil Approved',
              this.isCash()
                ? `${this.orderNo()} di-approve dan siap dibayar di Kasir.`
                : `Sales Order ${this.orderNo()} berhasil di-approve.`
            );
            this.loadExisting(this.orderId());
          } else {
            this.toast.error('Gagal Approve', res?.errDesc || 'Stok gudang mungkin tidak mencukupi.');
          }
        },
      });
  }

  async rejectOrder(): Promise<void> {
    if (!this.orderId()) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Batalkan Transaksi',
      message: `Batalkan (Cancel) dokumen ${this.orderNo()}?`,
      confirmLabel: 'Ya, Batalkan',
      variant: 'danger',
    });
    if (!ok) return;

    this.busy.set(true);
    this.service
      .reject(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Dibatalkan', `Dokumen ${this.orderNo()} dibatalkan.`);
            this.backToList();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal membatalkan dokumen.');
          }
        },
      });
  }

  printSo(): void {
    if (!this.orderId()) return;
    this.service.printSo(this.orderId()).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  printInvoice(): void {
    if (!this.orderId()) return;
    this.service.printInvoice(this.orderId()).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  getLineTotal(d: SalesOrderDetail): number {
    const gross = (Number(d.price) || 0) * (Number(d.qtyOrder) || 0);
    const after1 = gross - (gross * (Number(d.disc1) || 0)) / 100;
    const after2 = after1 - (after1 * (Number(d.disc2) || 0)) / 100;
    return Math.round(after2);
  }

  backToList(): void {
    this.router.navigate([this.routeBase()]);
  }
}

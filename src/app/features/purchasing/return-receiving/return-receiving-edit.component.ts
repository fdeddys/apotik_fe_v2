import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideArrowLeft,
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
import { Warehouse } from '../../master/master-basic.models';
import { WarehouseService } from '../../master/warehouse/warehouse.service';
import { Supplier } from '../../master/master-partner.models';
import { SupplierService } from '../../master/supplier/supplier.service';
import { Product } from '../../master/product/product.model';
import {
  ReturnReceive,
  ReturnReceiveDetail,
  ReturnReceivingService,
} from './return-receiving.service';

@Component({
  selector: 'app-return-receiving-edit',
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
  ],
  template: `
    <div class="space-y-6">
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
                  {{ returnId() ? returnNo() : 'Retur ke Supplier Baru' }}
                </h2>
                <app-status-badge [status]="status()" />
              </div>
              <p class="text-xs text-slate-400 mt-0.5">Pengembalian barang pembelian ke supplier</p>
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
                (click)="approveReturn()"
                [disabled]="busy() || detailTotal() === 0"
                class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
              >
                <svg lucideCheckCircle2 [size]="15"></svg>
                <span>Submit Retur</span>
              </button>
              <button
                type="button"
                (click)="rejectReturn()"
                [disabled]="busy()"
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
              >
                <svg lucideXCircle [size]="14"></svg>
                <span>Cancel</span>
              </button>
            }
            @if (status() === 20) {
              <button type="button" (click)="printPdf()" class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs">
                <svg lucidePrinter [size]="15"></svg>
                <span>Print PDF</span>
              </button>
            }
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5">
          <div class="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Retur</label>
              <input type="date" [ngModel]="returnDate()" (ngModelChange)="returnDate.set($event)" [disabled]="!isEditable()" class="app-input" />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Gudang Asal</label>
              <select class="app-select" [ngModel]="warehouseId()" (ngModelChange)="warehouseId.set(+$event)" [disabled]="!isEditable()">
                @for (wh of warehouses(); track wh.id) {
                  <option [ngValue]="wh.id">{{ wh.name }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label class="text-xs font-semibold text-slate-700">Supplier / PBF <span class="text-rose-500">*</span></label>
              <select class="app-select" [ngModel]="supplierId()" (ngModelChange)="supplierId.set(+$event)" [disabled]="!isEditable()">
                <option [ngValue]="0">-- Pilih Supplier --</option>
                @for (s of suppliers(); track s.id) {
                  <option [ngValue]="s.id">{{ s.name }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label class="text-xs font-semibold text-slate-700">Catatan / Alasan Retur</label>
              <textarea
                rows="2"
                [ngModel]="note()"
                (ngModelChange)="note.set($event)"
                [disabled]="!isEditable()"
                placeholder="Alasan retur (mis. kemasan rusak / mendekati expired)..."
                class="w-full rounded-xl border border-[#dce3ec] p-3 text-xs text-slate-800 outline-none focus:border-[var(--brand-primary)] disabled:bg-slate-50"
              ></textarea>
            </div>
          </div>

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
              <span class="text-lg font-extrabold" style="color: var(--brand-primary)">
                Rp {{ grandTotal() | number: '1.0-0' }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section class="app-card p-6">
        <h3 class="text-sm font-bold text-slate-800 mb-4">Daftar Item Retur</h3>

        @if (isEditable()) {
          <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-4 mb-5">
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div class="md:col-span-5 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Cari Produk / Obat</label>
                <app-product-autocomplete
                  #productPicker
                  placeholder="Ketik min 2 huruf nama obat..."
                  (productSelected)="onProductPicked($event)"
                />
              </div>
              <div class="md:col-span-2 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Harga (Small)</label>
                <input type="number" min="0" [ngModel]="priceAdded()" (ngModelChange)="priceAdded.set(+$event)" class="app-input !h-9 text-right font-semibold" />
              </div>
              <div class="md:col-span-1 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Qty</label>
                <input type="number" min="1" [ngModel]="qtyAdded()" (ngModelChange)="qtyAdded.set(+$event)" (keyup.enter)="addItem()" class="app-input !h-9 text-center font-semibold" />
              </div>
              <div class="md:col-span-1 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Disc %</label>
                <input type="number" min="0" max="100" [ngModel]="discAdded()" (ngModelChange)="discAdded.set(+$event)" (keyup.enter)="addItem()" class="app-input !h-9 text-center" />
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
                  <span>{{ addingItem() ? '...' : 'Tambah Item' }}</span>
                </button>
              </div>
            </div>
          </div>
        }

        <div class="overflow-x-auto rounded-xl border border-slate-200/70">
          <table class="app-table min-w-[50rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                @if (status() === 10 || status() === 1) {
                  <th class="w-14 !text-center">Del</th>
                }
                <th>Produk</th>
                <th class="w-32 !text-right">Harga</th>
                <th class="w-20 !text-center">Qty</th>
                <th class="w-28">Satuan</th>
                <th class="w-20 !text-center">Disc %</th>
                <th class="w-36 !text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              @for (d of details(); track d.id; let i = $index) {
                <tr>
                  <td class="text-center text-slate-500 font-medium">{{ (detailPage() - 1) * detailPageSize + i + 1 }}</td>
                  @if (status() === 10 || status() === 1) {
                    <td class="text-center">
                      <button type="button" (click)="deleteDetail(d)" class="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer">
                        <svg lucideTrash2 [size]="14"></svg>
                      </button>
                    </td>
                  }
                  <td class="font-semibold text-slate-800">{{ d.product?.name || '-' }}</td>
                  <td class="text-right font-mono text-xs">Rp {{ d.price | number: '1.0-0' }}</td>
                  <td class="text-center font-bold">{{ d.qty }}</td>
                  <td class="text-xs text-slate-600">{{ d.uom?.name || d.product?.smallUom?.name || '-' }}</td>
                  <td class="text-center text-xs">{{ d.disc1 || 0 }}%</td>
                  <td class="text-right font-bold">Rp {{ getLineTotal(d) | number: '1.0-0' }}</td>
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="status() === 10 || status() === 1 ? 8 : 7" class="text-center py-10 text-slate-400">
                    Belum ada item retur.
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
export class ReturnReceivingEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly service = inject(ReturnReceivingService);
  private readonly supplierService = inject(SupplierService);
  private readonly warehouseService = inject(WarehouseService);
  private readonly appConfig = inject(AppConfigService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly productPicker = viewChild<AppProductAutocompleteComponent>('productPicker');

  readonly suppliers = signal<Supplier[]>([]);
  readonly warehouses = signal<Warehouse[]>([]);
  readonly busy = signal(false);

  readonly returnId = signal<number>(0);
  readonly returnNo = signal<string>('');
  readonly returnDate = signal<string>(DateApiUtil.toYmd());
  readonly supplierId = signal<number>(0);
  readonly warehouseId = signal<number>(0);
  readonly note = signal<string>('');
  readonly status = signal<number>(0);
  readonly isTax = signal<boolean>(false);
  readonly total = signal<number>(0);

  readonly taxPercent = computed(() => this.appConfig.taxPercent());
  readonly taxAmount = computed(() =>
    this.isTax() ? Math.floor((this.total() * this.taxPercent()) / 100) : 0
  );
  readonly grandTotal = computed(() => this.total() + this.taxAmount());
  readonly isEditable = computed(() => this.status() === 0 || this.status() === 1 || this.status() === 10);

  readonly selectedProduct = signal<Product | null>(null);
  readonly priceAdded = signal<number>(0);
  readonly qtyAdded = signal<number>(1);
  readonly discAdded = signal<number>(0);
  readonly addingItem = signal(false);

  readonly previewLineTotal = computed(() => {
    const gross = (Number(this.priceAdded()) || 0) * (Number(this.qtyAdded()) || 0);
    const disc = Number(this.discAdded()) || 0;
    return Math.max(0, Math.round(gross - (gross * disc) / 100));
  });

  readonly details = signal<ReturnReceiveDetail[]>([]);
  readonly detailPage = signal(1);
  readonly detailPageSize = APP_DEFAULTS.pageSize;
  readonly detailTotal = signal(0);

  ngOnInit(): void {
    const paramId = Number(this.route.snapshot.paramMap.get('id') || 0);
    forkJoin({
      suppliers: this.supplierService.filter('', 1, 10000).pipe(catchError(() => of(null))),
      warehouses: this.warehouseService.getWarehouseIn().pipe(catchError(() => of(null))),
    }).subscribe(({ suppliers, warehouses }) => {
      const whList = warehouses?.contents ?? [];
      this.suppliers.set(suppliers?.contents ?? []);
      this.warehouses.set(whList);

      if (paramId > 0) {
        this.loadExisting(paramId);
      } else {
        this.warehouseId.set(whList[0]?.id ?? 0);
      }
    });
  }

  private loadExisting(id: number): void {
    forkJoin({
      header: this.service.findById(id),
      details: this.service.getDetails(id, 1, this.detailPageSize),
    }).subscribe({
      next: ({ header, details }) => {
        this.applyHeader(header);
        this.details.set(details?.contents ?? []);
        this.detailTotal.set(details?.totalRow ?? 0);
        this.detailPage.set(1);
      },
      error: () => {
        this.toast.error('Gagal', 'Dokumen retur tidak ditemukan.');
        this.backToList();
      },
    });
  }

  private applyHeader(r: ReturnReceive): void {
    this.returnId.set(r.id);
    this.returnNo.set(r.returnNo ?? '');
    this.returnDate.set(DateApiUtil.parseToYmd(r.returnDate) || DateApiUtil.toYmd());
    this.supplierId.set(r.supplierId ?? 0);
    this.warehouseId.set(r.warehouseId || this.warehouses()[0]?.id || 0);
    this.note.set(r.note ?? '');
    this.status.set(r.status ?? 10);
    this.isTax.set(Number(r.tax) > 0);
    this.total.set(Number(r.total) || 0);
  }

  private applySaveResult(res: ReturnReceive): void {
    const isNew = this.returnId() === 0 && res.id > 0;
    if (res.id) this.returnId.set(res.id);
    if (res.returnNo) this.returnNo.set(res.returnNo);
    if (res.status !== undefined) this.status.set(res.status);
    if (isNew) {
      this.location.replaceState(`/main/return-receive/${res.id}`);
    }
  }

  private buildHeaderPayload(): Partial<ReturnReceive> {
    return {
      id: this.returnId(),
      returnNo: this.returnNo(),
      returnDate: DateApiUtil.toIsoWib(this.returnDate()),
      supplierId: Number(this.supplierId()),
      warehouseId: Number(this.warehouseId()),
      note: this.note().trim(),
      tax: this.isTax() ? this.taxPercent() : 0,
      total: this.total(),
      grandTotal: this.grandTotal(),
      status: this.status() || 10,
    };
  }

  saveHeader(): void {
    if (!this.supplierId()) {
      this.toast.warning('Supplier Kosong', 'Pilih Supplier terlebih dahulu.');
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
            this.toast.success('Draft Tersimpan', `Retur ${res.returnNo || ''} tersimpan.`);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan header.');
          }
        },
      });
  }

  onProductPicked(product: Product | null): void {
    this.selectedProduct.set(product);
    if (!product) {
      this.priceAdded.set(0);
      return;
    }
    this.qtyAdded.set(1);
    this.discAdded.set(0);
    this.priceAdded.set(Number(product.hpp) || 0);
    this.service.getLastReceivePrice(product.id).subscribe({
      next: (lp) => {
        if (lp?.price) this.priceAdded.set(Number(lp.price));
      },
    });
  }

  addItem(): void {
    const prod = this.selectedProduct();
    const qty = Number(this.qtyAdded());
    const price = Number(this.priceAdded());
    const disc1 = Number(this.discAdded()) || 0;

    if (!prod || qty <= 0 || price < 0 || disc1 < 0 || disc1 > 100) {
      this.toast.warning('Input Tidak Valid', 'Pastikan produk terpilih, Qty > 0, dan Diskon 0–100%.');
      return;
    }

    if (this.returnId() === 0) {
      if (!this.supplierId()) {
        this.toast.warning('Supplier Kosong', 'Pilih Supplier terlebih dahulu.');
        return;
      }
      this.addingItem.set(true);
      this.service.saveHeader(this.buildHeaderPayload()).subscribe({
        next: (hdr) => {
          if (hdr?.id) {
            this.applySaveResult(hdr);
            this.submitDetail(prod, qty, price, disc1);
          } else {
            this.addingItem.set(false);
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat header.');
          }
        },
        error: () => this.addingItem.set(false),
      });
      return;
    }

    this.addingItem.set(true);
    this.submitDetail(prod, qty, price, disc1);
  }

  private submitDetail(prod: Product, qty: number, price: number, disc1: number): void {
    this.service
      .addDetail({
        id: 0,
        returnReceiveId: this.returnId(),
        productId: prod.id,
        qty,
        price,
        disc1,
        disc2: 0,
        uomId: prod.smallUomId,
      })
      .pipe(finalize(() => this.addingItem.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.productPicker()?.clear(true);
            this.reloadDetailsAndTotal(1);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menambah item.');
          }
        },
      });
  }

  reloadDetailsAndTotal(page = this.detailPage()): void {
    const id = this.returnId();
    if (!id) return;
    forkJoin({
      header: this.service.findById(id),
      details: this.service.getDetails(id, page, this.detailPageSize),
    }).subscribe({
      next: ({ header, details }) => {
        this.total.set(Number(header?.total) || 0);
        this.details.set(details?.contents ?? []);
        this.detailTotal.set(details?.totalRow ?? 0);
        this.detailPage.set(page);
      },
    });
  }

  async deleteDetail(d: ReturnReceiveDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Item Retur',
      message: `Hapus "${d.product?.name}" dari retur ini?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.deleteDetail(d.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Dihapus', 'Item retur dihapus.');
          this.reloadDetailsAndTotal(1);
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus item.');
        }
      },
    });
  }

  async approveReturn(): Promise<void> {
    if (!this.returnId() || this.detailTotal() === 0) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Submit Retur Supplier',
      message: `Submit retur ${this.returnNo()}? Stok gudang akan dikurangi sesuai item retur.`,
      confirmLabel: 'Ya, Submit',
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
            this.toast.success('Retur Disubmit', `Dokumen ${this.returnNo()} disubmit.`);
            this.loadExisting(this.returnId());
          } else {
            this.toast.error('Gagal Submit', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  async rejectReturn(): Promise<void> {
    if (!this.returnId()) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Batalkan Retur',
      message: `Batalkan (Cancel) dokumen retur ${this.returnNo()}?`,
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
            this.toast.success('Retur Dibatalkan', `Dokumen ${this.returnNo()} dibatalkan.`);
            this.backToList();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal membatalkan retur.');
          }
        },
      });
  }

  printPdf(): void {
    if (!this.returnId()) return;
    this.service.printPdf(this.returnId()).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  getLineTotal(d: ReturnReceiveDetail): number {
    const gross = (Number(d.price) || 0) * (Number(d.qty) || 0);
    const after1 = gross - (gross * (Number(d.disc1) || 0)) / 100;
    const after2 = after1 - (after1 * (Number(d.disc2) || 0)) / 100;
    return Math.round(after2);
  }

  backToList(): void {
    this.router.navigate(['/main/return-receive']);
  }
}

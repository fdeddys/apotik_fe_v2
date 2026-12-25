import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideArrowLeft,
  LucideArrowRight,
  LucideCheck,
  LucideCheckCircle2,
  LucidePlus,
  LucidePrinter,
  LucideSave,
  LucideTrash2,
  LucideXCircle,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { FileDownloadUtil } from '../../../core/api/file-download.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import { AppProductAutocompleteComponent } from '../../../shared/ui/product-autocomplete/app-product-autocomplete.component';
import { Warehouse } from '../../master/master-basic.models';
import { WarehouseService } from '../../master/warehouse/warehouse.service';
import { Product } from '../../master/product/product.model';
import { StockService } from '../stock/stock.service';
import {
  StockMutation,
  StockMutationDetail,
  StockMutationService,
} from './stock-mutation.service';

@Component({
  selector: 'app-stock-mutation-edit',
  standalone: true,
  imports: [
    DecimalPipe,
    FormsModule,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    AppProductAutocompleteComponent,
    LucideArrowLeft,
    LucideArrowRight,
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
                  {{ mutationId() ? mutationNo() : 'Mutasi Stok Baru' }}
                </h2>
                <app-status-badge [status]="status()" />
              </div>
              <p class="text-xs text-slate-400 mt-0.5">
                {{ mutationId() ? 'ID Dokumen #' + mutationId() : 'Pemindahan barang antar gudang' }}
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
                (click)="approveMutation()"
                [disabled]="busy() || detailTotal() === 0"
                class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
              >
                <svg lucideCheckCircle2 [size]="15"></svg>
                <span>Approve Mutasi</span>
              </button>
              <button
                type="button"
                (click)="rejectMutation()"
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
              <label class="text-xs font-semibold text-slate-700">Tanggal Mutasi</label>
              <input
                type="date"
                [ngModel]="mutationDate()"
                (ngModelChange)="mutationDate.set($event)"
                [disabled]="!isEditable()"
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Pemohon (Requestor)</label>
              <input
                type="text"
                [ngModel]="requestor()"
                (ngModelChange)="requestor.set($event)"
                [disabled]="!isEditable()"
                placeholder="Nama petugas pemohon..."
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">
                Gudang Asal (Keluar) <span class="text-rose-500">*</span>
              </label>
              <select
                class="app-select"
                [ngModel]="warehouseSourceId()"
                (ngModelChange)="warehouseSourceId.set(+$event); refreshSelectedProductStock()"
                [disabled]="!isEditable()"
              >
                @for (wh of warehouses(); track wh.id) {
                  <option [ngValue]="wh.id">{{ wh.name }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">
                Gudang Tujuan (Masuk) <span class="text-rose-500">*</span>
              </label>
              <select
                class="app-select"
                [ngModel]="warehouseDestId()"
                (ngModelChange)="warehouseDestId.set(+$event)"
                [disabled]="!isEditable()"
              >
                @for (wh of warehouses(); track wh.id) {
                  <option [ngValue]="wh.id">{{ wh.name }}</option>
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
                placeholder="Catatan pemindahan barang..."
                class="w-full rounded-xl border border-[#dce3ec] p-3 text-xs text-slate-800 outline-none focus:border-[var(--brand-primary)] disabled:bg-slate-50"
              ></textarea>
            </div>
          </div>

          <div class="lg:col-span-4 rounded-2xl bg-slate-50 border border-slate-200/80 p-5 flex flex-col justify-between space-y-4">
            <div class="space-y-2">
              <div class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Arah Pemindahan</div>
              <div class="flex items-center gap-2 text-xs font-bold text-slate-800">
                <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 truncate">
                  {{ sourceWarehouseName() }}
                </span>
                <svg lucideArrowRight [size]="15" style="color: var(--brand-primary)" class="shrink-0"></svg>
                <span class="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 truncate">
                  {{ destWarehouseName() }}
                </span>
              </div>
              @if (warehouseSourceId() > 0 && warehouseSourceId() === warehouseDestId()) {
                <div class="text-[11px] font-semibold text-rose-600">
                  Gudang asal dan tujuan harus berbeda!
                </div>
              }
            </div>

            <div class="pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="text-xs font-bold uppercase tracking-wide text-slate-500">Total Item</span>
              <span class="text-lg font-extrabold" style="color: var(--brand-primary)">
                {{ detailTotal() }} baris
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- Detail Items Card -->
      <section class="app-card p-6">
        <h3 class="text-sm font-bold text-slate-800 mb-4">Daftar Item Mutasi</h3>

        @if (isEditable()) {
          <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-4 mb-5">
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div class="md:col-span-6 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Cari Produk / Obat</label>
                <app-product-autocomplete
                  #productPicker
                  placeholder="Ketik min 2 huruf nama obat..."
                  (productSelected)="onProductPicked($event)"
                />
              </div>

              <div class="md:col-span-2 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Stok Gudang Asal</label>
                <input
                  type="text"
                  [value]="sourceStockDisplay()"
                  disabled
                  class="app-input !h-9 text-center font-mono font-bold"
                />
              </div>

              <div class="md:col-span-2 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">
                  Qty Mutasi {{ selectedProduct()?.smallUom?.name ? '(' + selectedProduct()!.smallUom!.name + ')' : '' }}
                </label>
                <input
                  type="number"
                  min="1"
                  [ngModel]="qtyAdded()"
                  (ngModelChange)="qtyAdded.set(+$event)"
                  (keyup.enter)="addItem()"
                  class="app-input !h-9 text-center font-bold"
                />
              </div>

              <div class="md:col-span-2">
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
          <table class="app-table min-w-[50rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                @if (status() === 10 || status() === 1) {
                  <th class="w-16 !text-center">Del</th>
                }
                <th>Produk / Obat</th>
                <th class="w-36 !text-center">Qty</th>
                <th class="w-28">Satuan</th>
                <th class="w-32 !text-right">HPP</th>
                <th class="w-36 !text-right">Subtotal HPP</th>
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
                  <td class="text-center">
                    @if (status() === 10 || status() === 1) {
                      <div class="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          [(ngModel)]="d.qty"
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
                      <span class="font-mono font-bold text-slate-800">{{ d.qty | number: '1.0-0' }}</span>
                    }
                  </td>
                  <td class="text-xs text-slate-600">{{ d.uom?.name || d.product?.smallUom?.name || '-' }}</td>
                  <td class="text-right font-mono text-xs text-slate-600">
                    Rp {{ (d.hpp || 0) | number: '1.0-0' }}
                  </td>
                  <td class="text-right font-mono text-xs font-bold text-slate-800">
                    Rp {{ ((d.hpp || 0) * (d.qty || 0)) | number: '1.0-0' }}
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="status() === 10 || status() === 1 ? 7 : 6" class="text-center py-10 text-slate-400">
                    Belum ada item mutasi. Cari obat di atas untuk menambahkan.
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
          (pageChange)="reloadDetails($event)"
        />
      </section>
    </div>
  `,
})
export class StockMutationEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly service = inject(StockMutationService);
  private readonly warehouseService = inject(WarehouseService);
  private readonly stockService = inject(StockService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly productPicker = viewChild<AppProductAutocompleteComponent>('productPicker');

  readonly warehouses = signal<Warehouse[]>([]);
  readonly busy = signal(false);

  readonly mutationId = signal<number>(0);
  readonly mutationNo = signal<string>('');
  readonly mutationDate = signal<string>(DateApiUtil.toYmd());
  readonly warehouseSourceId = signal<number>(0);
  readonly warehouseDestId = signal<number>(0);
  readonly requestor = signal<string>('');
  readonly note = signal<string>('');
  readonly status = signal<number>(0);

  readonly isEditable = computed(() => this.status() === 0 || this.status() === 1 || this.status() === 10);
  readonly sourceWarehouseName = computed(
    () => this.warehouses().find((w) => w.id === this.warehouseSourceId())?.name || 'Pilih Asal'
  );
  readonly destWarehouseName = computed(
    () => this.warehouses().find((w) => w.id === this.warehouseDestId())?.name || 'Pilih Tujuan'
  );

  readonly selectedProduct = signal<Product | null>(null);
  readonly sourceStockQty = signal<number | null>(null);
  readonly qtyAdded = signal<number>(1);
  readonly addingItem = signal(false);

  readonly sourceStockDisplay = computed(() => {
    if (!this.selectedProduct()) return '-';
    const q = this.sourceStockQty();
    return q === null ? '...' : `${q} ${this.selectedProduct()?.smallUom?.name || ''}`;
  });

  readonly details = signal<StockMutationDetail[]>([]);
  readonly detailPage = signal(1);
  readonly detailPageSize = APP_DEFAULTS.pageSize;
  readonly detailTotal = signal(0);

  ngOnInit(): void {
    const paramId = Number(this.route.snapshot.paramMap.get('id') || 0);
    this.warehouseService
      .getAll()
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        const list = res?.contents ?? [];
        this.warehouses.set(list);
        if (paramId > 0) {
          this.loadExisting(paramId);
        } else {
          this.warehouseSourceId.set(list[0]?.id ?? 0);
          this.warehouseDestId.set(list[1]?.id ?? list[0]?.id ?? 0);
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
        this.toast.error('Gagal', 'Dokumen Mutasi Stok tidak ditemukan.');
        this.backToList();
      },
    });
  }

  private applyHeader(m: StockMutation): void {
    this.mutationId.set(m.id);
    this.mutationNo.set(m.stockMutationNo ?? '');
    this.mutationDate.set(DateApiUtil.parseToYmd(m.mutationDate) || DateApiUtil.toYmd());
    this.warehouseSourceId.set(m.warehouseSourceId || this.warehouses()[0]?.id || 0);
    this.warehouseDestId.set(m.warehouseDestId || this.warehouses()[1]?.id || 0);
    this.requestor.set(m.requestor ?? '');
    this.note.set(m.note ?? '');
    this.status.set(m.status ?? 10);
  }

  private applySaveResult(res: StockMutation): void {
    const isNew = this.mutationId() === 0 && res.id > 0;
    if (res.id) this.mutationId.set(res.id);
    if (res.stockMutationNo) this.mutationNo.set(res.stockMutationNo);
    if (res.status !== undefined) this.status.set(res.status);
    if (isNew) {
      this.location.replaceState(`/main/stock-mutation/${res.id}`);
    }
  }

  private validateWarehouses(): boolean {
    if (!this.warehouseSourceId() || !this.warehouseDestId()) {
      this.toast.warning('Gudang Belum Dipilih', 'Pilih Gudang Asal dan Gudang Tujuan.');
      return false;
    }
    if (this.warehouseSourceId() === this.warehouseDestId()) {
      this.toast.warning('Gudang Sama', 'Gudang Asal dan Gudang Tujuan tidak boleh sama.');
      return false;
    }
    return true;
  }

  private buildHeaderPayload(): Partial<StockMutation> {
    return {
      id: this.mutationId(),
      stockMutationNo: this.mutationNo(),
      mutationDate: DateApiUtil.toIsoWib(this.mutationDate()),
      warehouseSourceId: Number(this.warehouseSourceId()),
      warehouseDestId: Number(this.warehouseDestId()),
      requestor: this.requestor().trim(),
      note: this.note().trim(),
      status: this.status() || 10,
    };
  }

  saveHeader(): void {
    if (!this.validateWarehouses()) return;

    this.busy.set(true);
    this.service
      .saveHeader(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00' || res?.id) {
            this.applySaveResult(res);
            this.toast.success('Draft Tersimpan', `Mutasi ${res.stockMutationNo || ''} tersimpan.`);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan header.');
          }
        },
      });
  }

  onProductPicked(prod: Product | null): void {
    this.selectedProduct.set(prod);
    this.qtyAdded.set(1);
    this.refreshSelectedProductStock();
  }

  refreshSelectedProductStock(): void {
    const prod = this.selectedProduct();
    const whId = this.warehouseSourceId();
    if (!prod || !whId) {
      this.sourceStockQty.set(null);
      return;
    }
    this.sourceStockQty.set(null);
    this.stockService.getByProductId(prod.id, 1, 50).subscribe({
      next: (res) => {
        const match = (res?.contents ?? []).find((s) => s.warehouseId === whId);
        this.sourceStockQty.set(match ? Number(match.qty) : 0);
      },
      error: () => this.sourceStockQty.set(0),
    });
  }

  addItem(): void {
    const prod = this.selectedProduct();
    const qty = Number(this.qtyAdded());

    if (!prod) {
      this.toast.warning('Produk Belum Dipilih', 'Pilih produk terlebih dahulu.');
      return;
    }
    if (isNaN(qty) || qty <= 0) {
      this.toast.warning('Qty Tidak Valid', 'Qty mutasi harus lebih besar dari 0.');
      return;
    }

    if (this.mutationId() === 0) {
      if (!this.validateWarehouses()) return;
      this.addingItem.set(true);
      this.service.saveHeader(this.buildHeaderPayload()).subscribe({
        next: (hdr) => {
          if (hdr?.id) {
            this.applySaveResult(hdr);
            this.submitDetail(prod, qty);
          } else {
            this.addingItem.set(false);
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat header mutasi.');
          }
        },
        error: () => this.addingItem.set(false),
      });
      return;
    }

    this.addingItem.set(true);
    this.submitDetail(prod, qty);
  }

  private submitDetail(prod: Product, qty: number): void {
    this.service
      .saveDetail({
        id: 0,
        mutationId: this.mutationId(),
        productId: prod.id,
        qty,
        hpp: Number(prod.hpp) || 0,
        uomId: prod.smallUomId,
      })
      .pipe(finalize(() => this.addingItem.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.productPicker()?.clear(true);
            this.sourceStockQty.set(null);
            this.qtyAdded.set(1);
            this.reloadDetails(1);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menambahkan item.');
          }
        },
      });
  }

  saveInlineQty(d: StockMutationDetail): void {
    const qty = Number(d.qty);
    if (isNaN(qty) || qty <= 0) {
      this.toast.warning('Qty Tidak Valid', 'Qty mutasi harus lebih besar dari 0.');
      return;
    }

    // Use saveDetail (POST /api/stock-mutation-detail) with existing ID to avoid backend /updateItemQty bug
    this.service
      .saveDetail({
        id: d.id,
        mutationId: d.mutationId,
        productId: d.productId,
        qty,
        hpp: d.hpp,
        uomId: d.uomId,
      })
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Qty Diperbarui', `Qty ${d.product?.name || ''} disimpan.`);
            this.reloadDetails();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal mengubah qty.');
          }
        },
      });
  }

  reloadDetails(page = this.detailPage()): void {
    const id = this.mutationId();
    if (!id) return;
    this.service.getDetails(id, page, this.detailPageSize).subscribe({
      next: (res) => {
        this.details.set(res?.contents ?? []);
        this.detailTotal.set(res?.totalRow ?? 0);
        this.detailPage.set(page);
      },
    });
  }

  async deleteDetail(d: StockMutationDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Item Mutasi',
      message: `Hapus "${d.product?.name}" dari mutasi ini?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.deleteDetail(d.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Item Dihapus', 'Item mutasi dihapus.');
          this.reloadDetails(1);
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus item.');
        }
      },
    });
  }

  async approveMutation(): Promise<void> {
    if (!this.validateWarehouses() || !this.mutationId() || this.detailTotal() === 0) return;

    const ok = await this.confirmDialog.confirm({
      title: 'Approve Mutasi Stok',
      message: `Approve Mutasi ${this.mutationNo()} dari "${this.sourceWarehouseName()}" ke "${this.destWarehouseName()}"? Stok kedua gudang akan langsung diperbarui.`,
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
            this.toast.success('Mutasi Approved', `Dokumen ${this.mutationNo()} berhasil di-approve.`);
            this.loadExisting(this.mutationId());
          } else {
            this.toast.error('Gagal Approve', res?.errDesc || 'Stok gudang asal mungkin tidak mencukupi.');
          }
        },
      });
  }

  async rejectMutation(): Promise<void> {
    if (!this.mutationId()) return;

    const ok = await this.confirmDialog.confirm({
      title: 'Batalkan Mutasi Stok',
      message: `Batalkan (Cancel) Mutasi ${this.mutationNo()}?`,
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
            this.toast.success('Mutasi Dibatalkan', `Mutasi ${this.mutationNo()} dibatalkan.`);
            this.backToList();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal membatalkan mutasi.');
          }
        },
      });
  }

  printPdf(): void {
    if (!this.mutationId()) return;
    this.service.printPdf(this.mutationId()).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  backToList(): void {
    this.router.navigate(['/main/stock-mutation']);
  }
}

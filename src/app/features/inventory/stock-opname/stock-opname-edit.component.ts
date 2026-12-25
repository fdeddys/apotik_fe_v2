import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideAlertTriangle,
  LucideArrowLeft,
  LucideCheck,
  LucideCheckCircle2,
  LucideDownload,
  LucidePlus,
  LucideSave,
  LucideTrash2,
  LucideUpload,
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
import { StockOpname, StockOpnameDetail, StockOpnameService } from './stock-opname.service';

@Component({
  selector: 'app-stock-opname-edit',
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
    LucideDownload,
    LucideUpload,
    LucidePlus,
    LucideTrash2,
    LucideCheck,
    LucideAlertTriangle,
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
                  {{ opnameId() ? opnameNo() : 'Stock Opname Baru' }}
                </h2>
                <app-status-badge [status]="status()" />
              </div>
              <p class="text-xs text-slate-400 mt-0.5">
                {{ opnameId() ? 'ID Dokumen #' + opnameId() : 'Hitung fisik gudang via CSV Template atau input manual' }}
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
                (click)="approveOpname()"
                [disabled]="busy() || detailTotal() === 0"
                class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
              >
                <svg lucideCheckCircle2 [size]="15"></svg>
                <span>Approve Opname</span>
              </button>
            }
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5">
          <div class="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Opname</label>
              <input
                type="date"
                [ngModel]="opnameDate()"
                (ngModelChange)="opnameDate.set($event)"
                [disabled]="!isEditable()"
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">
                Gudang <span class="text-rose-500">*</span>
              </label>
              <select
                class="app-select"
                [ngModel]="warehouseId()"
                (ngModelChange)="warehouseId.set(+$event); refreshSelectedProductStock()"
                [disabled]="!isEditable() || detailTotal() > 0"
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
                placeholder="Catatan pelaksanaan stock opname..."
                class="w-full rounded-xl border border-[#dce3ec] p-3 text-xs text-slate-800 outline-none focus:border-[var(--brand-primary)] disabled:bg-slate-50"
              ></textarea>
            </div>
          </div>

          <!-- CSV Template Import/Export Card + Total -->
          <div class="lg:col-span-5 rounded-2xl bg-slate-50 border border-slate-200/80 p-5 flex flex-col justify-between space-y-4">
            @if (isEditable()) {
              <div class="space-y-2.5">
                <div class="text-xs font-bold text-slate-700">Import / Export Template CSV</div>
                <p class="text-[11px] text-slate-500 leading-relaxed">
                  Unduh template stok gudang (pemisah titik koma <code class="font-mono bg-white px-1 rounded">;</code>),
                  isi kolom Qty fisik, lalu unggah kembali.
                </p>
                <div class="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    (click)="downloadTemplate()"
                    [disabled]="downloading() || !warehouseId()"
                    class="btn-secondary-outline !h-9 text-xs disabled:opacity-50"
                  >
                    <svg lucideDownload [size]="14"></svg>
                    <span>{{ downloading() ? 'Mengunduh...' : 'Download CSV' }}</span>
                  </button>

                  <input
                    #csvInput
                    type="file"
                    accept=".csv,text/csv"
                    class="hidden"
                    (change)="onCsvSelected($event)"
                  />
                  <button
                    type="button"
                    (click)="csvInput.click()"
                    [disabled]="uploading() || !warehouseId()"
                    class="btn-brand-gradient !h-9 !py-0 inline-flex items-center gap-1.5 text-xs disabled:opacity-50"
                  >
                    <svg lucideUpload [size]="14"></svg>
                    <span>{{ uploading() ? 'Mengunggah...' : 'Upload CSV' }}</span>
                  </button>
                </div>
              </div>
            }

            <div class="pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="text-xs font-bold uppercase tracking-wide text-slate-500">Total Selisih (Rp)</span>
              <span
                class="text-lg font-extrabold font-mono"
                [class.text-emerald-700]="total() >= 0"
                [class.text-rose-600]="total() < 0"
              >
                Rp {{ total() | number: '1.0-0' }}
              </span>
            </div>
          </div>
        </div>

        @if (isEditable()) {
          <div class="mt-4 rounded-xl bg-amber-50 border border-amber-200/80 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
            <svg lucideAlertTriangle [size]="16" class="text-amber-600 shrink-0 mt-0.5"></svg>
            <div>
              <b>Perhatian saat Approve Opname:</b> Sesuai aturan sistem backend, produk yang ada di daftar ini akan
              diset stoknya mengikuti <b>Qty Fisik</b>, sedangkan produk aktif di gudang ini yang <b>tidak tercantum</b>
              dalam opname akan di-reset ke <b>0</b>. Pastikan menggunakan <b>Download CSV</b> jika melakukan opname menyeluruh.
            </div>
          </div>
        }
      </section>

      <!-- Detail Items Card -->
      <section class="app-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h3 class="text-sm font-bold text-slate-800 m-0">
            Daftar Item Opname ({{ detailTotal() | number: '1.0-0' }} produk)
          </h3>
        </div>

        <!-- Working Manual Item Entry Bar -->
        @if (isEditable()) {
          <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-4 mb-5">
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div class="md:col-span-5 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Tambah Produk Manual</label>
                <app-product-autocomplete
                  #productPicker
                  placeholder="Ketik min 2 huruf nama obat..."
                  (productSelected)="onProductPicked($event)"
                />
              </div>

              <div class="md:col-span-2 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">Stok Sistem</label>
                <input
                  type="text"
                  [value]="systemStockDisplay()"
                  disabled
                  class="app-input !h-9 text-center font-mono font-bold"
                />
              </div>

              <div class="md:col-span-2 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">
                  Qty Fisik {{ selectedProduct()?.smallUom?.name ? '(' + selectedProduct()!.smallUom!.name + ')' : '' }}
                </label>
                <input
                  type="number"
                  min="0"
                  [ngModel]="qtyAdded()"
                  (ngModelChange)="qtyAdded.set(+$event)"
                  (keyup.enter)="addItem()"
                  class="app-input !h-9 text-center font-bold"
                />
              </div>

              <div class="md:col-span-3">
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
          <table class="app-table min-w-[60rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                @if (status() === 10 || status() === 1) {
                  <th class="w-14 !text-center">Del</th>
                }
                <th>Produk / Obat</th>
                <th class="w-24">Satuan</th>
                <th class="w-28 !text-right">Stok Sistem</th>
                <th class="w-36 !text-center">Qty Fisik</th>
                <th class="w-24 !text-right">Selisih</th>
                <th class="w-28 !text-right">HPP</th>
                <th class="w-36 !text-right">Nilai Selisih</th>
              </tr>
            </thead>
            <tbody>
              @for (d of details(); track d.id; let i = $index) {
                @let diff = (d.qty || 0) - (d.qtyOnSystem || 0);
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
                  <td class="text-xs text-slate-600">{{ d.uom?.name || d.product?.smallUom?.name || '-' }}</td>
                  <td class="text-right font-mono text-xs text-slate-600">
                    {{ (d.qtyOnSystem || 0) | number: '1.0-0' }}
                  </td>
                  <td class="text-center">
                    @if (status() === 10 || status() === 1) {
                      <div class="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          [(ngModel)]="d.qty"
                          (keyup.enter)="saveInlineQty(d)"
                          class="app-input !h-8 !w-20 !px-2 text-center font-mono text-xs font-bold"
                        />
                        <button
                          type="button"
                          (click)="saveInlineQty(d)"
                          class="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          title="Simpan Qty Fisik"
                        >
                          <svg lucideCheck [size]="13"></svg>
                        </button>
                      </div>
                    } @else {
                      <span class="font-mono font-bold text-slate-900">{{ d.qty | number: '1.0-0' }}</span>
                    }
                  </td>
                  <td
                    class="text-right font-mono text-xs font-bold"
                    [class.text-emerald-600]="diff > 0"
                    [class.text-rose-600]="diff < 0"
                    [class.text-slate-400]="diff === 0"
                  >
                    {{ diff > 0 ? '+' + diff : diff }}
                  </td>
                  <td class="text-right font-mono text-xs text-slate-600">
                    Rp {{ (d.hpp || 0) | number: '1.0-0' }}
                  </td>
                  <td
                    class="text-right font-mono text-xs font-bold"
                    [class.text-emerald-700]="diff * (d.hpp || 0) > 0"
                    [class.text-rose-600]="diff * (d.hpp || 0) < 0"
                    [class.text-slate-500]="diff * (d.hpp || 0) === 0"
                  >
                    Rp {{ (diff * (d.hpp || 0)) | number: '1.0-0' }}
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="status() === 10 || status() === 1 ? 9 : 8" class="text-center py-10 text-slate-400">
                    Belum ada item opname. Unggah file CSV hasil hitung fisik atau tambahkan produk manual di atas.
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
export class StockOpnameEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly service = inject(StockOpnameService);
  private readonly warehouseService = inject(WarehouseService);
  private readonly stockService = inject(StockService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly productPicker = viewChild<AppProductAutocompleteComponent>('productPicker');
  readonly csvInput = viewChild<ElementRef<HTMLInputElement>>('csvInput');

  readonly warehouses = signal<Warehouse[]>([]);
  readonly busy = signal(false);
  readonly downloading = signal(false);
  readonly uploading = signal(false);

  readonly opnameId = signal<number>(0);
  readonly opnameNo = signal<string>('');
  readonly opnameDate = signal<string>(DateApiUtil.toYmd());
  readonly warehouseId = signal<number>(0);
  readonly note = signal<string>('');
  readonly total = signal<number>(0);
  readonly status = signal<number>(0);

  readonly isEditable = computed(() => this.status() === 0 || this.status() === 1 || this.status() === 10);

  readonly selectedProduct = signal<Product | null>(null);
  readonly systemStockQty = signal<number | null>(null);
  readonly qtyAdded = signal<number>(0);
  readonly addingItem = signal(false);

  readonly systemStockDisplay = computed(() => {
    if (!this.selectedProduct()) return '-';
    const q = this.systemStockQty();
    return q === null ? '...' : `${q} ${this.selectedProduct()?.smallUom?.name || ''}`;
  });

  readonly details = signal<StockOpnameDetail[]>([]);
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
          this.warehouseId.set(list[0]?.id ?? 0);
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
        this.toast.error('Gagal', 'Dokumen Stock Opname tidak ditemukan.');
        this.backToList();
      },
    });
  }

  private applyHeader(op: StockOpname): void {
    this.opnameId.set(op.id);
    this.opnameNo.set(op.stockOpnameNo ?? '');
    this.opnameDate.set(DateApiUtil.parseToYmd(op.stockOpnameDate) || DateApiUtil.toYmd());
    this.warehouseId.set(op.warehouseId || this.warehouses()[0]?.id || 0);
    this.note.set(op.note ?? '');
    this.total.set(Number(op.Total) || 0);
    this.status.set(op.status ?? 10);
  }

  private applySaveResult(res: StockOpname): void {
    const isNew = this.opnameId() === 0 && res.id > 0;
    if (res.id) this.opnameId.set(res.id);
    if (res.stockOpnameNo) this.opnameNo.set(res.stockOpnameNo);
    if (res.status !== undefined) this.status.set(res.status);
    if (isNew) {
      this.location.replaceState(`/main/stock-opname/${res.id}`);
    }
  }

  private buildHeaderPayload(): Partial<StockOpname> {
    return {
      id: this.opnameId(),
      stockOpnameNo: this.opnameNo(),
      stockOpnameDate: DateApiUtil.toIsoWib(this.opnameDate()),
      warehouseId: Number(this.warehouseId()),
      note: this.note().trim(),
      Total: this.total(),
      status: this.status() || 10,
    };
  }

  saveHeader(): void {
    if (!this.warehouseId()) {
      this.toast.warning('Gudang Belum Dipilih', 'Pilih Gudang terlebih dahulu.');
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
            this.toast.success('Draft Tersimpan', `Stock Opname ${res.stockOpnameNo || ''} tersimpan.`);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan header.');
          }
        },
      });
  }

  downloadTemplate(): void {
    const whId = this.warehouseId();
    if (!whId || this.downloading()) return;
    const whName = this.warehouses().find((w) => w.id === whId)?.code || `WH-${whId}`;

    this.downloading.set(true);
    this.service
      .downloadTemplate(whId)
      .pipe(finalize(() => this.downloading.set(false)))
      .subscribe({
        next: (blob) => {
          const filename = `stock-opname-${whName}-${DateApiUtil.toYmd()}.csv`;
          FileDownloadUtil.downloadCsvBlob(blob, filename);
          this.toast.success('Template Diunduh', `File ${filename} berhasil diunduh.`);
        },
        error: () => this.toast.error('Gagal Unduh', 'Gagal mengunduh template CSV.'),
      });
  }

  onCsvSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const resetInput = () => {
      if (this.csvInput()?.nativeElement) {
        this.csvInput()!.nativeElement.value = '';
      }
    };

    const doUpload = (targetId: number) => {
      this.uploading.set(true);
      this.service
        .uploadTemplate(targetId, file)
        .pipe(
          finalize(() => {
            this.uploading.set(false);
            resetInput();
          })
        )
        .subscribe({
          next: (res) => {
            if (res?.errCode === '00') {
              this.toast.success('CSV Terunggah', 'Seluruh item opname dari CSV berhasil dimuat.');
              this.reloadDetailsAndTotal(1);
            } else {
              this.toast.error('Gagal Upload CSV', res?.errDesc || 'Periksa format pemisah titik koma (;).');
            }
          },
          error: () => this.toast.error('Gagal Upload CSV', 'Terjadi kesalahan saat mengunggah file.'),
        });
    };

    if (this.opnameId() === 0) {
      if (!this.warehouseId()) {
        this.toast.warning('Gudang Kosong', 'Pilih Gudang terlebih dahulu.');
        resetInput();
        return;
      }
      this.uploading.set(true);
      this.service.saveHeader(this.buildHeaderPayload()).subscribe({
        next: (hdr) => {
          if (hdr?.id) {
            this.applySaveResult(hdr);
            doUpload(hdr.id);
          } else {
            this.uploading.set(false);
            resetInput();
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat draft Stock Opname.');
          }
        },
        error: () => {
          this.uploading.set(false);
          resetInput();
        },
      });
      return;
    }

    doUpload(this.opnameId());
  }

  onProductPicked(prod: Product | null): void {
    this.selectedProduct.set(prod);
    this.qtyAdded.set(0);
    this.refreshSelectedProductStock();
  }

  refreshSelectedProductStock(): void {
    const prod = this.selectedProduct();
    const whId = this.warehouseId();
    if (!prod || !whId) {
      this.systemStockQty.set(null);
      return;
    }
    this.systemStockQty.set(null);
    this.stockService.getByProductId(prod.id, 1, 50).subscribe({
      next: (res) => {
        const match = (res?.contents ?? []).find((s) => s.warehouseId === whId);
        const sysQty = match ? Number(match.qty) : 0;
        this.systemStockQty.set(sysQty);
        this.qtyAdded.set(sysQty);
      },
      error: () => this.systemStockQty.set(0),
    });
  }

  addItem(): void {
    const prod = this.selectedProduct();
    const qty = Number(this.qtyAdded());

    if (!prod) {
      this.toast.warning('Produk Belum Dipilih', 'Pilih produk terlebih dahulu.');
      return;
    }
    if (isNaN(qty) || qty < 0) {
      this.toast.warning('Qty Tidak Valid', 'Qty fisik minimal 0.');
      return;
    }

    if (this.opnameId() === 0) {
      if (!this.warehouseId()) {
        this.toast.warning('Gudang Kosong', 'Pilih Gudang terlebih dahulu.');
        return;
      }
      this.addingItem.set(true);
      this.service.saveHeader(this.buildHeaderPayload()).subscribe({
        next: (hdr) => {
          if (hdr?.id) {
            this.applySaveResult(hdr);
            this.submitDetail(prod, qty);
          } else {
            this.addingItem.set(false);
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat draft opname.');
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
        stockOpnameId: this.opnameId(),
        productId: prod.id,
        qty,
        qtyOnSystem: this.systemStockQty() ?? 0,
        hpp: Number(prod.hpp) || 0,
        uomId: prod.smallUomId,
      })
      .pipe(finalize(() => this.addingItem.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.productPicker()?.clear(true);
            this.systemStockQty.set(null);
            this.qtyAdded.set(0);
            this.reloadDetailsAndTotal(1);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menambahkan item.');
          }
        },
      });
  }

  saveInlineQty(d: StockOpnameDetail): void {
    const qty = Number(d.qty);
    if (isNaN(qty) || qty < 0) {
      this.toast.warning('Qty Tidak Valid', 'Qty fisik tidak boleh negatif.');
      return;
    }

    // Use saveDetail (POST /api/stock-opname-detail) with existing ID to avoid backend /updateItemQty bug
    this.service
      .saveDetail({
        id: d.id,
        stockOpnameId: d.stockOpnameId,
        productId: d.productId,
        qty,
        qtyOnSystem: d.qtyOnSystem,
        hpp: d.hpp,
        uomId: d.uomId,
      })
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Qty Diperbarui', `Qty fisik ${d.product?.name || ''} disimpan.`);
            this.reloadDetailsAndTotal();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal mengubah qty.');
          }
        },
      });
  }

  reloadDetailsAndTotal(page = this.detailPage()): void {
    const id = this.opnameId();
    if (!id) return;
    forkJoin({
      header: this.service.findById(id),
      details: this.service.getDetails(id, page, this.detailPageSize),
    }).subscribe({
      next: ({ header, details }) => {
        this.total.set(Number(header?.Total) || 0);
        this.details.set(details?.contents ?? []);
        this.detailTotal.set(details?.totalRow ?? 0);
        this.detailPage.set(page);
      },
    });
  }

  async deleteDetail(d: StockOpnameDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Item Opname',
      message: `Hapus "${d.product?.name}" dari daftar opname ini?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.deleteDetail(d.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Item Dihapus', 'Item opname dihapus.');
          this.reloadDetailsAndTotal(1);
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus item.');
        }
      },
    });
  }

  async approveOpname(): Promise<void> {
    if (!this.opnameId() || this.detailTotal() === 0) return;

    const ok = await this.confirmDialog.confirm({
      title: 'Approve Stock Opname',
      message: `Approve Stock Opname ${this.opnameNo()}? Seluruh stok di gudang terpilih akan disesuaikan dengan daftar ini (produk yang tidak tercantum di daftar akan diset ke 0). Proses ini tidak dapat dibatalkan.`,
      confirmLabel: 'Ya, Approve Opname',
      variant: 'warning',
    });
    if (!ok) return;

    this.busy.set(true);
    this.service
      .approve(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Opname Approved', `Stock Opname ${this.opnameNo()} berhasil diproses.`);
            this.loadExisting(this.opnameId());
          } else {
            this.toast.error('Gagal Approve', res?.errDesc || 'Terjadi kesalahan saat approve opname.');
          }
        },
      });
  }

  backToList(): void {
    this.router.navigate(['/main/stock-opname']);
  }
}

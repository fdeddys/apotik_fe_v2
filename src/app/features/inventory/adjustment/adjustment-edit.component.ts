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
import { Adjustment, AdjustmentDetail, AdjustmentService } from './adjustment.service';

@Component({
  selector: 'app-adjustment-edit',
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
                  {{ adjId() ? adjNo() : 'Stock Adjustment Baru' }}
                </h2>
                <app-status-badge [status]="status()" />
              </div>
              <p class="text-xs text-slate-400 mt-0.5">
                {{ adjId() ? 'ID Dokumen #' + adjId() : 'Penyesuaian stok (+) tambah atau (-) kurang per gudang' }}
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
                (click)="approveAdjustment()"
                [disabled]="busy() || detailTotal() === 0"
                class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
              >
                <svg lucideCheckCircle2 [size]="15"></svg>
                <span>Approve Adjustment</span>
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
              <label class="text-xs font-semibold text-slate-700">Tanggal Adjustment</label>
              <input
                type="date"
                [ngModel]="adjDate()"
                (ngModelChange)="adjDate.set($event)"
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
                (ngModelChange)="warehouseId.set(+$event)"
                [disabled]="!isEditable()"
              >
                @for (wh of warehouses(); track wh.id) {
                  <option [ngValue]="wh.id">{{ wh.name }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label class="text-xs font-semibold text-slate-700">Alasan / Catatan Penyesuaian</label>
              <textarea
                rows="2"
                [ngModel]="note()"
                (ngModelChange)="note.set($event)"
                [disabled]="!isEditable()"
                placeholder="Contoh: Koreksi selisih fisik, barang pecah, obat expired..."
                class="w-full rounded-xl border border-[#dce3ec] p-3 text-xs text-slate-800 outline-none focus:border-[var(--brand-primary)] disabled:bg-slate-50"
              ></textarea>
            </div>
          </div>

          <div class="lg:col-span-4 rounded-2xl bg-slate-50 border border-slate-200/80 p-5 flex flex-col justify-between space-y-3">
            <div class="text-xs text-slate-500 leading-relaxed">
              Gunakan angka <b class="text-emerald-700">positif (+)</b> untuk menambah stok, atau angka
              <b class="text-rose-600">negatif (-)</b> untuk mengurangi stok gudang terpilih.
            </div>
            <div class="pt-3 border-t border-slate-200 flex items-center justify-between">
              <span class="text-xs font-bold uppercase tracking-wide text-slate-500">Total Nilai (HPP)</span>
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
      </section>

      <!-- Detail Items Card -->
      <section class="app-card p-6">
        <h3 class="text-sm font-bold text-slate-800 mb-4">Daftar Item Penyesuaian</h3>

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
                <label class="text-[11px] font-semibold text-slate-600">HPP Satuan</label>
                <input
                  type="text"
                  [value]="'Rp ' + (hppAdded() | number: '1.0-0')"
                  disabled
                  class="app-input !h-9 text-right font-mono font-semibold"
                />
              </div>

              <div class="md:col-span-2 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-600">
                  Qty (+ / -) {{ selectedProduct()?.smallUom?.name ? '(' + selectedProduct()!.smallUom!.name + ')' : '' }}
                </label>
                <input
                  type="number"
                  [ngModel]="qtyAdded()"
                  (ngModelChange)="qtyAdded.set(+$event)"
                  (keyup.enter)="addItem()"
                  class="app-input !h-9 text-center font-bold"
                />
              </div>

              <div class="md:col-span-3 flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-slate-500 text-right">
                  Nilai: Rp {{ (hppAdded() * qtyAdded()) | number: '1.0-0' }}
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
          <table class="app-table min-w-[52rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                @if (status() === 10 || status() === 1) {
                  <th class="w-16 !text-center">Del</th>
                }
                <th>Produk / Obat</th>
                <th class="w-32 !text-right">HPP</th>
                <th class="w-40 !text-center">Qty (+/-)</th>
                <th class="w-28">Satuan</th>
                <th class="w-36 !text-right">Total Nilai</th>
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
                    Rp {{ (d.hpp || 0) | number: '1.0-0' }}
                  </td>
                  <td class="text-center">
                    @if (status() === 10 || status() === 1) {
                      <div class="inline-flex items-center gap-1">
                        <input
                          type="number"
                          [(ngModel)]="d.qty"
                          (keyup.enter)="saveInlineQty(d)"
                          class="app-input !h-8 !w-24 !px-2 text-center font-mono text-xs font-bold"
                          [class.text-emerald-700]="d.qty > 0"
                          [class.text-rose-600]="d.qty < 0"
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
                      <span
                        class="font-mono font-bold text-xs"
                        [class.text-emerald-700]="d.qty > 0"
                        [class.text-rose-600]="d.qty < 0"
                      >
                        {{ d.qty > 0 ? '+' + d.qty : d.qty }}
                      </span>
                    }
                  </td>
                  <td class="text-xs text-slate-600">{{ d.uom?.name || d.product?.smallUom?.name || '-' }}</td>
                  <td
                    class="text-right font-mono font-bold text-xs"
                    [class.text-emerald-700]="(d.hpp * d.qty) >= 0"
                    [class.text-rose-600]="(d.hpp * d.qty) < 0"
                  >
                    Rp {{ (d.hpp * d.qty) | number: '1.0-0' }}
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="status() === 10 || status() === 1 ? 7 : 6" class="text-center py-10 text-slate-400">
                    Belum ada item adjustment. Cari obat di atas untuk menambahkan.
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
export class AdjustmentEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly service = inject(AdjustmentService);
  private readonly warehouseService = inject(WarehouseService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly productPicker = viewChild<AppProductAutocompleteComponent>('productPicker');

  readonly warehouses = signal<Warehouse[]>([]);
  readonly busy = signal(false);

  readonly adjId = signal<number>(0);
  readonly adjNo = signal<string>('');
  readonly adjDate = signal<string>(DateApiUtil.toYmd());
  readonly warehouseId = signal<number>(0);
  readonly note = signal<string>('');
  readonly total = signal<number>(0);
  readonly status = signal<number>(0);

  readonly isEditable = computed(() => this.status() === 0 || this.status() === 1 || this.status() === 10);

  readonly selectedProduct = signal<Product | null>(null);
  readonly hppAdded = signal<number>(0);
  readonly qtyAdded = signal<number>(1);
  readonly addingItem = signal(false);

  readonly details = signal<AdjustmentDetail[]>([]);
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
        this.toast.error('Gagal', 'Dokumen Adjustment tidak ditemukan.');
        this.backToList();
      },
    });
  }

  private applyHeader(adj: Adjustment): void {
    this.adjId.set(adj.id);
    this.adjNo.set(adj.adjustmentNo ?? '');
    this.adjDate.set(DateApiUtil.parseToYmd(adj.adjustmentDate) || DateApiUtil.toYmd());
    this.warehouseId.set(adj.warehouseId || this.warehouses()[0]?.id || 0);
    this.note.set(adj.note ?? '');
    this.total.set(Number(adj.total) || 0);
    this.status.set(adj.status ?? 10);
  }

  private applySaveResult(res: Adjustment): void {
    const isNew = this.adjId() === 0 && res.id > 0;
    if (res.id) this.adjId.set(res.id);
    if (res.adjustmentNo) this.adjNo.set(res.adjustmentNo);
    if (res.status !== undefined) this.status.set(res.status);
    if (isNew) {
      this.location.replaceState(`/main/adjustment/${res.id}`);
    }
  }

  private buildHeaderPayload(): Partial<Adjustment> {
    return {
      id: this.adjId(),
      adjustmentNo: this.adjNo(),
      adjustmentDate: DateApiUtil.toIsoWib(this.adjDate()),
      warehouseId: Number(this.warehouseId()),
      note: this.note().trim(),
      total: this.total(),
      status: this.status() || 10,
    };
  }

  saveHeader(): void {
    if (!this.warehouseId()) {
      this.toast.warning('Gudang Belum Dipilih', 'Silakan pilih Gudang terlebih dahulu.');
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
            this.toast.success('Draft Tersimpan', `Adjustment ${res.adjustmentNo || ''} tersimpan.`);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan header.');
          }
        },
      });
  }

  onProductPicked(prod: Product | null): void {
    this.selectedProduct.set(prod);
    if (!prod) {
      this.hppAdded.set(0);
      return;
    }
    this.hppAdded.set(Number(prod.hpp) || 0);
    this.qtyAdded.set(1);
  }

  addItem(): void {
    const prod = this.selectedProduct();
    const qty = Number(this.qtyAdded());

    if (!prod) {
      this.toast.warning('Produk Belum Dipilih', 'Pilih produk terlebih dahulu.');
      return;
    }
    if (isNaN(qty) || qty === 0) {
      this.toast.warning('Qty Tidak Valid', 'Qty penyesuaian tidak boleh 0 (isi angka + atau -).');
      return;
    }

    if (this.adjId() === 0) {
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
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat draft adjustment.');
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
      .addDetail({
        id: 0,
        adjustmentId: this.adjId(),
        productId: prod.id,
        qty,
        hpp: this.hppAdded(),
        uomId: prod.smallUomId,
      })
      .pipe(finalize(() => this.addingItem.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.productPicker()?.clear(true);
            this.qtyAdded.set(1);
            this.reloadDetailsAndTotal(1);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menambahkan item.');
          }
        },
      });
  }

  saveInlineQty(d: AdjustmentDetail): void {
    const qty = Number(d.qty);
    if (isNaN(qty) || qty === 0) {
      this.toast.warning('Qty Tidak Valid', 'Qty penyesuaian tidak boleh 0.');
      return;
    }

    this.service.updateQty(d.id, qty, this.adjId()).subscribe({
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
    const id = this.adjId();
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

  async deleteDetail(d: AdjustmentDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Item Adjustment',
      message: `Hapus "${d.product?.name}" dari penyesuaian ini?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.deleteDetail(d.id, this.adjId()).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Item Dihapus', 'Item berhasil dihapus.');
          this.reloadDetailsAndTotal(1);
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus item.');
        }
      },
    });
  }

  async approveAdjustment(): Promise<void> {
    if (!this.adjId() || this.detailTotal() === 0) return;

    const ok = await this.confirmDialog.confirm({
      title: 'Approve Stock Adjustment',
      message: `Approve Adjustment ${this.adjNo()}? Stok gudang akan langsung disesuaikan dan dicatat di Kartu Stok.`,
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
            this.toast.success('Adjustment Approved', `Dokumen ${this.adjNo()} berhasil di-approve.`);
            this.loadExisting(this.adjId());
          } else {
            this.toast.error('Gagal Approve', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  printPdf(): void {
    if (!this.adjId()) return;
    this.service.printPdf(this.adjId()).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  backToList(): void {
    this.router.navigate(['/main/adjustment']);
  }
}

import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { DatePipe, DecimalPipe, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideArrowLeft,
  LucideCheckCircle2,
  LucideLink2,
  LucideLink2Off,
  LucidePlus,
  LucidePrinter,
  LucideSave,
  LucideSearch,
  LucideTrash2,
  LucideXCircle,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { AppConfigService } from '../../../core/config/app-config.service';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { FileDownloadUtil } from '../../../core/api/file-download.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import { AppProductAutocompleteComponent } from '../../../shared/ui/product-autocomplete/app-product-autocomplete.component';
import { Warehouse } from '../../master/master-basic.models';
import { WarehouseService } from '../../master/warehouse/warehouse.service';
import { Supplier } from '../../master/master-partner.models';
import { SupplierService } from '../../master/supplier/supplier.service';
import { Product } from '../../master/product/product.model';
import { PurchaseOrder } from '../purchase-order/purchase-order.model';
import { PurchaseOrderService } from '../purchase-order/purchase-order.service';
import { Receive, ReceiveDetail } from './receiving.model';
import { ReceivingService } from './receiving.service';

@Component({
  selector: 'app-receiving-edit',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppDialogComponent,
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
    LucideLink2,
    LucideLink2Off,
    LucideSearch,
  ],
  templateUrl: './receiving-edit.component.html',
})
export class ReceivingEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly receiveService = inject(ReceivingService);
  private readonly poService = inject(PurchaseOrderService);
  private readonly supplierService = inject(SupplierService);
  private readonly warehouseService = inject(WarehouseService);
  private readonly appConfig = inject(AppConfigService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly productPicker = viewChild<AppProductAutocompleteComponent>('productPicker');

  readonly suppliers = signal<Supplier[]>([]);
  readonly warehouses = signal<Warehouse[]>([]);
  readonly loading = signal(false);
  readonly busy = signal(false);

  // Header fields
  readonly receiveId = signal<number>(0);
  readonly receiveNo = signal<string>('');
  readonly receiveDate = signal<string>(DateApiUtil.toYmd());
  readonly supplierId = signal<number>(0);
  readonly warehouseId = signal<number>(0);
  readonly poNo = signal<string>('');
  readonly status = signal<number>(0);
  readonly note = signal<string>('');
  readonly isTax = signal<boolean>(false);

  readonly isEditable = computed(() => this.status() === 0 || this.status() === 1 || this.status() === 10);

  // All detail rows (fetched up to 1000, paginated client-side for smooth bulk editing)
  readonly details = signal<ReceiveDetail[]>([]);
  readonly detailPage = signal(1);
  readonly detailPageSize = APP_DEFAULTS.pageSize;
  readonly selectedDetailIds = signal<Set<number>>(new Set());

  readonly pagedDetails = computed(() => {
    const start = (this.detailPage() - 1) * this.detailPageSize;
    return this.details().slice(start, start + this.detailPageSize);
  });

  // Live totals computed directly from current inline Big+Small qty values
  readonly subtotal = computed(() => {
    return this.details().reduce((sum, d) => sum + this.computeRowTotal(d), 0);
  });
  readonly taxPercent = computed(() => this.appConfig.taxPercent());
  readonly taxAmount = computed(() =>
    this.isTax() ? Math.floor((this.subtotal() * this.taxPercent()) / 100) : 0
  );
  readonly grandTotal = computed(() => this.subtotal() + this.taxAmount());

  // Add item bar
  readonly selectedProduct = signal<Product | null>(null);
  readonly priceAdded = signal<number>(0);
  readonly qtyBigAdded = signal<number>(0);
  readonly qtySmallAdded = signal<number>(0);
  readonly disc1Added = signal<number>(0);
  readonly disc2Added = signal<number>(0);
  readonly batchAdded = signal<string>('');
  readonly edAdded = signal<string>('');
  readonly addingItem = signal(false);

  readonly addItemTotalQtySmall = computed(() => {
    const prod = this.selectedProduct();
    const factor = prod?.qtyUom || 1;
    return (Number(this.qtyBigAdded()) || 0) * factor + (Number(this.qtySmallAdded()) || 0);
  });

  readonly addItemPreviewTotal = computed(() => {
    return this.calcDiscountedTotal(
      this.priceAdded(),
      this.addItemTotalQtySmall(),
      this.disc1Added(),
      this.disc2Added()
    );
  });

  // Search PO Modal
  readonly searchPoModalVisible = signal(false);
  readonly poSearchQuery = signal('');
  readonly poSearchResults = signal<PurchaseOrder[]>([]);
  readonly poSearchPage = signal(1);
  readonly poSearchTotal = signal(0);
  readonly loadingPoSearch = signal(false);

  // Remove PO Choice Dialog
  readonly removePoDialogVisible = signal(false);

  ngOnInit(): void {
    const paramId = Number(this.route.snapshot.paramMap.get('id') || 0);
    this.loading.set(true);

    forkJoin({
      suppliers: this.supplierService.filter('', 1, 10000).pipe(catchError(() => of(null))),
      warehouses: this.warehouseService.getWarehouseIn().pipe(catchError(() => of(null))),
    }).subscribe(({ suppliers, warehouses }) => {
      const suppList = suppliers?.contents ?? [];
      const whList = warehouses?.contents ?? [];
      this.suppliers.set(suppList);
      this.warehouses.set(whList);

      if (paramId > 0) {
        this.loadExisting(paramId);
      } else {
        this.receiveId.set(0);
        this.receiveNo.set('');
        this.receiveDate.set(DateApiUtil.toYmd());
        this.supplierId.set(0);
        this.warehouseId.set(whList[0]?.id ?? 0);
        this.poNo.set('');
        this.status.set(0);
        this.note.set('');
        this.isTax.set(false);
        this.details.set([]);
        this.loading.set(false);
      }
    });
  }

  private loadExisting(id: number): void {
    this.loading.set(true);
    forkJoin({
      header: this.receiveService.findById(id),
      details: this.receiveService.getDetails(id, 1, 1000),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ header, details }) => {
          this.applyHeader(header);
          this.setDetailsFromServer(details?.contents ?? []);
        },
        error: () => {
          this.toast.error('Gagal Memuat', 'Dokumen Receiving tidak ditemukan.');
          this.backToList();
        },
      });
  }

  private applyHeader(rv: Receive): void {
    this.receiveId.set(rv.id);
    this.receiveNo.set(rv.receiveNo ?? '');
    this.receiveDate.set(DateApiUtil.parseToYmd(rv.receiveDate) || DateApiUtil.toYmd());
    this.supplierId.set(rv.supplierId ?? 0);
    this.warehouseId.set(rv.warehouseId || this.warehouses()[0]?.id || 0);
    this.poNo.set(rv.poNo ?? '');
    this.status.set(rv.status ?? 10);
    this.note.set(rv.note ?? '');
    this.isTax.set(Number(rv.tax) > 0);
  }

  private applySaveResult(res: Receive): void {
    const isNew = this.receiveId() === 0 && res.id > 0;
    if (res.id) this.receiveId.set(res.id);
    if (res.receiveNo) this.receiveNo.set(res.receiveNo);
    if (res.status !== undefined) this.status.set(res.status);
    if (isNew) {
      this.location.replaceState(`/main/receive/${res.id}`);
    }
  }

  private setDetailsFromServer(rows: ReceiveDetail[]): void {
    const mapped = rows.map((d) => {
      const factor = d.product?.qtyUom || 1;
      const totalQty = Number(d.qty) || 0;
      const qtyUomBig = Math.floor(totalQty / factor);
      const qtyUomSmall = totalQty - qtyUomBig * factor;
      return {
        ...d,
        qtyUomBig,
        qtyUomSmall,
        ed: DateApiUtil.parseToYmd(d.ed),
      };
    });
    this.details.set(mapped);
    this.selectedDetailIds.set(new Set());
  }

  private buildHeaderPayload(): Partial<Receive> {
    return {
      id: this.receiveId(),
      receiveNo: this.receiveNo(),
      receiveDate: DateApiUtil.toIsoWib(this.receiveDate()),
      supplierId: Number(this.supplierId()),
      warehouseId: Number(this.warehouseId()),
      poNo: this.poNo(),
      note: this.note().trim(),
      tax: this.isTax() ? this.taxPercent() : 0,
      total: this.subtotal(),
      grandTotal: this.grandTotal(),
      status: this.status() || 10,
    };
  }

  saveHeader(silent = false): void {
    if (!this.supplierId()) {
      this.toast.warning('Supplier Belum Dipilih', 'Silakan pilih Supplier terlebih dahulu.');
      return;
    }
    if (!this.warehouseId()) {
      this.toast.warning('Gudang Belum Dipilih', 'Silakan pilih Gudang tujuan.');
      return;
    }

    this.busy.set(true);
    this.receiveService
      .saveHeader(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00' || res?.id) {
            this.applySaveResult(res);
            if (!silent) {
              this.toast.success('Receiving Tersimpan', `Draft ${res.receiveNo || ''} tersimpan.`);
            }
          } else {
            this.toast.error('Gagal Menyimpan', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  onProductPicked(product: Product | null): void {
    this.selectedProduct.set(product);
    if (!product) {
      this.priceAdded.set(0);
      this.disc1Added.set(0);
      this.disc2Added.set(0);
      return;
    }
    this.qtyBigAdded.set(0);
    this.qtySmallAdded.set(1);
    this.batchAdded.set('');
    this.edAdded.set('');
    this.priceAdded.set(Number(product.hpp) || 0);

    this.poService.getLastPrice(product.id).subscribe({
      next: (lp) => {
        if (lp) {
          this.priceAdded.set(Number(lp.price || lp.hpp || product.hpp || 0));
          this.disc1Added.set(Number(lp.disc1 || 0));
          this.disc2Added.set(Number(lp.disc2 || 0));
        }
      },
    });
  }

  addItem(): void {
    const prod = this.selectedProduct();
    const totalQty = this.addItemTotalQtySmall();
    const price = Number(this.priceAdded());
    const disc1 = Number(this.disc1Added()) || 0;
    const disc2 = Number(this.disc2Added()) || 0;

    if (!prod) {
      this.toast.warning('Produk Belum Dipilih', 'Pilih produk dari daftar pencarian.');
      return;
    }
    if (totalQty <= 0) {
      this.toast.warning('Qty Tidak Valid', 'Isi Qty Big atau Qty Small lebih besar dari 0.');
      return;
    }
    if (price < 0 || disc1 < 0 || disc1 > 100 || disc2 < 0 || disc2 > 100) {
      this.toast.warning('Input Tidak Valid', 'Periksa harga dan persentase diskon (0–100%).');
      return;
    }

    if (this.receiveId() === 0) {
      if (!this.supplierId() || !this.warehouseId()) {
        this.toast.warning('Header Belum Lengkap', 'Pilih Supplier dan Gudang terlebih dahulu.');
        return;
      }
      this.addingItem.set(true);
      this.receiveService.saveHeader(this.buildHeaderPayload()).subscribe({
        next: (hdr) => {
          if (hdr?.id) {
            this.applySaveResult(hdr);
            this.submitNewItem(prod, totalQty, price, disc1, disc2);
          } else {
            this.addingItem.set(false);
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat header Receiving.');
          }
        },
        error: () => this.addingItem.set(false),
      });
      return;
    }

    this.addingItem.set(true);
    this.submitNewItem(prod, totalQty, price, disc1, disc2);
  }

  private submitNewItem(
    prod: Product,
    qty: number,
    price: number,
    disc1: number,
    disc2: number
  ): void {
    this.receiveService
      .addDetail({
        id: 0,
        receiveId: this.receiveId(),
        productId: prod.id,
        qty,
        price,
        disc1,
        disc2,
        uomId: prod.smallUomId,
        batchNo: this.batchAdded().trim(),
        ed: this.edAdded().trim(),
      })
      .pipe(finalize(() => this.addingItem.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.productPicker()?.clear(true);
            this.qtyBigAdded.set(0);
            this.qtySmallAdded.set(0);
            this.batchAdded.set('');
            this.edAdded.set('');
            this.reloadDetails();
          } else {
            this.toast.error('Gagal Menambah Item', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  reloadDetails(): void {
    const id = this.receiveId();
    if (!id) return;
    this.receiveService.getDetails(id, 1, 1000).subscribe({
      next: (res) => {
        this.setDetailsFromServer(res?.contents ?? []);
      },
    });
  }

  /** Triggers reactive recomputation whenever an inline input changes */
  onInlineChange(): void {
    this.details.update((rows) => [...rows]);
  }

  saveAllDetails(): void {
    if (!this.receiveId() || this.details().length === 0 || this.busy()) return;

    const payload: Partial<ReceiveDetail>[] = this.details().map((d) => {
      const factor = d.product?.qtyUom || 1;
      const qty = (Number(d.qtyUomBig) || 0) * factor + (Number(d.qtyUomSmall) || 0);
      return {
        id: d.id,
        receiveId: d.receiveId,
        productId: d.productId,
        qty,
        price: Number(d.price) || 0,
        disc1: Number(d.disc1) || 0,
        disc2: Number(d.disc2) || 0,
        uomId: d.uomId,
        batchNo: (d.batchNo ?? '').trim(),
        ed: (d.ed ?? '').trim(),
      };
    });

    this.busy.set(true);
    this.receiveService
      .updateDetailsBulk(payload)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Detail Diperbarui', 'Seluruh perubahan item berhasil disimpan.');
            this.reloadDetails();
          } else {
            this.toast.error('Gagal Update Detail', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  toggleSelectDetail(id: number): void {
    this.selectedDetailIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async deleteSingleDetail(d: ReceiveDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Item Receiving',
      message: `Hapus "${d.product?.name}" dari penerimaan ini?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.receiveService.deleteDetail(d.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Item Dihapus', 'Item berhasil dihapus.');
          this.reloadDetails();
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus item.');
        }
      },
    });
  }

  async deleteSelectedDetails(): Promise<void> {
    const ids = Array.from(this.selectedDetailIds());
    if (ids.length === 0) return;

    const ok = await this.confirmDialog.confirm({
      title: `Hapus ${ids.length} Item Terpilih`,
      message: `Yakin ingin menghapus ${ids.length} item yang dicentang?`,
      confirmLabel: 'Ya, Hapus Semua',
      variant: 'danger',
    });
    if (!ok) return;

    this.busy.set(true);
    this.receiveService
      .deleteMulti(ids)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.selectedDetailIds.set(new Set());
            this.toast.success('Item Dihapus', `${ids.length} item berhasil dihapus.`);
            this.reloadDetails();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus item terpilih.');
          }
        },
      });
  }

  // --- PO Search & Linkage ---
  openSearchPoModal(): void {
    if (!this.supplierId()) {
      this.toast.warning('Supplier Belum Dipilih', 'Pilih Supplier terlebih dahulu untuk mencari PO.');
      return;
    }
    this.poSearchQuery.set('');
    this.poSearchPage.set(1);
    this.searchPoModalVisible.set(true);
    this.loadApprovedPos(1);
  }

  loadApprovedPos(page = 1): void {
    this.loadingPoSearch.set(true);
    this.poService
      .filter(
        {
          supplierId: Number(this.supplierId()),
          purchaseOrderNumber: this.poSearchQuery().trim(),
          status: 20,
        },
        page,
        10
      )
      .pipe(finalize(() => this.loadingPoSearch.set(false)))
      .subscribe({
        next: (res) => {
          this.poSearchResults.set(res?.contents ?? []);
          this.poSearchTotal.set(res?.totalRow ?? 0);
          this.poSearchPage.set(page);
        },
        error: () => this.poSearchResults.set([]),
      });
  }

  async pullFromPo(po: PurchaseOrder): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Tarik Data dari PO',
      message: `Tarik seluruh item dari PO "${po.purchaseOrderNo}" ke Receiving ini?`,
      confirmLabel: 'Ya, Tarik PO',
      variant: 'primary',
    });
    if (!ok) return;

    this.busy.set(true);
    const executeSaveByPo = () => {
      this.receiveService
        .saveByPo({
          ...this.buildHeaderPayload(),
          poNo: po.purchaseOrderNo,
        })
        .pipe(finalize(() => this.busy.set(false)))
        .subscribe({
          next: (res) => {
            const targetId = res?.id || this.receiveId();
            if ((res?.errCode === '00' || res?.id) && targetId > 0) {
              this.searchPoModalVisible.set(false);
              this.toast.success('PO Ditarik', `Item dari ${po.purchaseOrderNo} berhasil dimuat.`);
              this.loadExisting(targetId);
            } else {
              this.toast.error('Gagal Tarik PO', res?.errDesc || 'Terjadi kesalahan.');
            }
          },
        });
    };

    // Backend SaveByPO requires an existing receive.ID (> 0) so details link properly
    if (this.receiveId() === 0) {
      this.receiveService.saveHeader(this.buildHeaderPayload()).subscribe({
        next: (hdr) => {
          if (hdr?.id) {
            this.applySaveResult(hdr);
            executeSaveByPo();
          } else {
            this.busy.set(false);
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat header Receiving.');
          }
        },
        error: () => this.busy.set(false),
      });
      return;
    }

    executeSaveByPo();
  }

  confirmRemovePo(clearItems: boolean): void {
    this.removePoDialogVisible.set(false);
    this.busy.set(true);
    this.receiveService
      .removePo(this.buildHeaderPayload(), clearItems)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success(
              'PO Dilepas',
              clearItems ? 'PO dilepas dan seluruh item dibersihkan.' : 'PO dilepas, item tetap dipertahankan.'
            );
            this.loadExisting(this.receiveId());
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal melepas PO.');
          }
        },
      });
  }

  async approveReceiving(): Promise<void> {
    if (!this.receiveId() || this.details().length === 0) {
      this.toast.warning('Item Kosong', 'Tambahkan minimal 1 item obat sebelum Approve.');
      return;
    }

    const ok = await this.confirmDialog.confirm({
      title: 'Approve Receiving',
      message: `Approve Receiving ${this.receiveNo()}? Stok gudang & HPP akan langsung diperbarui dan dokumen tidak bisa diedit lagi.`,
      confirmLabel: 'Ya, Approve',
      variant: 'primary',
    });
    if (!ok) return;

    this.busy.set(true);
    // Save bulk edits first so latest qty/batch/ed are persisted before approval
    const detailPayload: Partial<ReceiveDetail>[] = this.details().map((d) => {
      const factor = d.product?.qtyUom || 1;
      const qty = (Number(d.qtyUomBig) || 0) * factor + (Number(d.qtyUomSmall) || 0);
      return {
        id: d.id,
        receiveId: d.receiveId,
        productId: d.productId,
        qty,
        price: Number(d.price) || 0,
        disc1: Number(d.disc1) || 0,
        disc2: Number(d.disc2) || 0,
        uomId: d.uomId,
        batchNo: (d.batchNo ?? '').trim(),
        ed: (d.ed ?? '').trim(),
      };
    });

    this.receiveService.updateDetailsBulk(detailPayload).subscribe({
      next: () => {
        this.receiveService
          .approve(this.buildHeaderPayload())
          .pipe(finalize(() => this.busy.set(false)))
          .subscribe({
            next: (res) => {
              if (res?.errCode === '00') {
                this.toast.success('Receiving Approved', `Dokumen ${this.receiveNo()} berhasil di-approve.`);
                this.loadExisting(this.receiveId());
              } else {
                this.toast.error('Gagal Approve', res?.errDesc || 'Terjadi kesalahan.');
              }
            },
          });
      },
      error: () => this.busy.set(false),
    });
  }

  async rejectReceiving(): Promise<void> {
    if (!this.receiveId()) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Batalkan Receiving',
      message: `Batalkan (Reject) Receiving ${this.receiveNo()}?`,
      confirmLabel: 'Ya, Batalkan',
      variant: 'danger',
    });
    if (!ok) return;

    this.busy.set(true);
    this.receiveService
      .reject(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Receiving Dibatalkan', `Dokumen ${this.receiveNo()} dibatalkan.`);
            this.backToList();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal membatalkan Receiving.');
          }
        },
      });
  }

  printPdf(): void {
    if (!this.receiveId()) return;
    this.receiveService.printPdf(this.receiveId()).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  computeRowTotal(d: ReceiveDetail): number {
    const factor = d.product?.qtyUom || 1;
    const qty = (Number(d.qtyUomBig) || 0) * factor + (Number(d.qtyUomSmall) || 0);
    return this.calcDiscountedTotal(d.price, qty, d.disc1, d.disc2);
  }

  private calcDiscountedTotal(price: number, qty: number, disc1: number, disc2: number): number {
    const gross = (Number(price) || 0) * (Number(qty) || 0);
    const after1 = gross - (gross * (Number(disc1) || 0)) / 100;
    const after2 = after1 - (after1 * (Number(disc2) || 0)) / 100;
    return Math.round(after2);
  }

  backToList(): void {
    this.router.navigate(['/main/receive']);
  }
}

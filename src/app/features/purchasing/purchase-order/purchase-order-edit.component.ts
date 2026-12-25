import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideArrowLeft,
  LucideCheckCircle2,
  LucidePencil,
  LucidePlus,
  LucidePrinter,
  LucideRotateCcw,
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
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import { AppProductAutocompleteComponent } from '../../../shared/ui/product-autocomplete/app-product-autocomplete.component';
import { Supplier } from '../../master/master-partner.models';
import { SupplierService } from '../../master/supplier/supplier.service';
import { Product } from '../../master/product/product.model';
import { PurchaseOrder, PurchaseOrderDetail } from './purchase-order.model';
import { PurchaseOrderService } from './purchase-order.service';

interface UomOption {
  id: number;
  name: string;
  qtyFactor: number;
  isBig: boolean;
}

@Component({
  selector: 'app-purchase-order-edit',
  standalone: true,
  imports: [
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
    LucideRotateCcw,
    LucidePrinter,
    LucidePlus,
    LucidePencil,
    LucideTrash2,
  ],
  templateUrl: './purchase-order-edit.component.html',
})
export class PurchaseOrderEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly poService = inject(PurchaseOrderService);
  private readonly supplierService = inject(SupplierService);
  private readonly appConfig = inject(AppConfigService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly productPicker = viewChild<AppProductAutocompleteComponent>('productPicker');

  readonly suppliers = signal<Supplier[]>([]);
  readonly loading = signal(false);
  readonly busy = signal(false);

  // Header state
  readonly poId = signal<number>(0);
  readonly poNo = signal<string>('');
  readonly poDate = signal<string>(DateApiUtil.toYmd());
  readonly supplierId = signal<number>(0);
  readonly typePo = signal<string>('0');
  readonly status = signal<number>(0);
  readonly note = signal<string>('');
  readonly isTax = signal<boolean>(false);
  readonly total = signal<number>(0);

  readonly taxPercent = computed(() => this.appConfig.taxPercent());
  readonly taxAmount = computed(() =>
    this.isTax() ? Math.floor((this.total() * this.taxPercent()) / 100) : 0
  );
  readonly grandTotal = computed(() => this.total() + this.taxAmount());

  readonly isEditable = computed(() => this.status() === 0 || this.status() === 1 || this.status() === 10);
  readonly productFilterTipePo = computed(() =>
    this.typePo() === '1' || this.typePo() === '2' ? '1' : ''
  );

  // Add item bar state
  readonly selectedProduct = signal<Product | null>(null);
  readonly uomOptions = signal<UomOption[]>([]);
  readonly selectedUomId = signal<number>(0);
  readonly baseSmallPrice = signal<number>(0);
  readonly qtyAdded = signal<number>(1);
  readonly discAdded = signal<number>(0);
  readonly addingItem = signal(false);

  readonly selectedUomOption = computed(() =>
    this.uomOptions().find((u) => u.id === Number(this.selectedUomId())) ?? null
  );
  readonly displayUnitPrice = computed(() => {
    const factor = this.selectedUomOption()?.qtyFactor ?? 1;
    return Math.round(this.baseSmallPrice() * factor);
  });
  readonly previewLineTotal = computed(() => {
    const gross = this.displayUnitPrice() * (Number(this.qtyAdded()) || 0);
    const disc = Number(this.discAdded()) || 0;
    return Math.max(0, Math.round(gross - (gross * disc) / 100));
  });

  // Details table state
  readonly details = signal<PurchaseOrderDetail[]>([]);
  readonly detailPage = signal(1);
  readonly detailPageSize = APP_DEFAULTS.pageSize;
  readonly detailTotal = signal(0);

  // Edit Line Item Modal state
  readonly editModalVisible = signal(false);
  readonly editingDetail = signal<PurchaseOrderDetail | null>(null);
  readonly editUomOptions = signal<UomOption[]>([]);
  readonly editUomId = signal<number>(0);
  readonly editPoQty = signal<number>(1);
  readonly editPoPrice = signal<number>(0);
  readonly editDisc1 = signal<number>(0);
  readonly savingDetail = signal(false);

  ngOnInit(): void {
    const paramId = Number(this.route.snapshot.paramMap.get('id') || 0);
    const paramType = this.route.snapshot.paramMap.get('typePo') || '0';
    this.typePo.set(paramType);

    this.loading.set(true);
    this.supplierService
      .filter('', 1, 10000)
      .pipe(
        catchError(() => of(null)),
        finalize(() => {
          if (paramId === 0) this.loading.set(false);
        })
      )
      .subscribe((suppRes) => {
        this.suppliers.set(suppRes?.contents ?? []);
        if (paramId > 0) {
          this.loadExistingPo(paramId);
        } else {
          this.resetForNew(paramType);
        }
      });
  }

  private resetForNew(typePo: string): void {
    this.poId.set(0);
    this.poNo.set('');
    this.poDate.set(DateApiUtil.toYmd());
    this.supplierId.set(0);
    this.typePo.set(typePo);
    this.status.set(0);
    this.note.set('');
    this.isTax.set(false);
    this.total.set(0);
    this.details.set([]);
    this.detailTotal.set(0);
    this.detailPage.set(1);
  }

  private loadExistingPo(id: number): void {
    this.loading.set(true);
    forkJoin({
      header: this.poService.findById(id),
      details: this.poService.getDetails(id, 1, this.detailPageSize),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ header, details }) => {
          this.applyHeader(header);
          this.details.set(details?.contents ?? []);
          this.detailTotal.set(details?.totalRow ?? 0);
          this.detailPage.set(1);
        },
        error: () => {
          this.toast.error('Gagal Memuat PO', 'Dokumen Purchase Order tidak ditemukan.');
          this.backToList();
        },
      });
  }

  private applyHeader(po: PurchaseOrder): void {
    this.poId.set(po.id);
    this.poNo.set(po.purchaseOrderNo ?? '');
    this.poDate.set(DateApiUtil.parseToYmd(po.purchaseOrderDate) || DateApiUtil.toYmd());
    this.supplierId.set(po.supplierId ?? 0);
    this.typePo.set(po.typePo || this.typePo());
    this.status.set(po.status ?? 10);
    this.note.set(po.note ?? '');
    this.isTax.set(Boolean(po.isTax) || Number(po.tax) > 0);
    this.total.set(Number(po.total) || 0);
  }

  private applySaveResult(res: PurchaseOrder): void {
    const isNew = this.poId() === 0 && res.id > 0;
    if (res.id) this.poId.set(res.id);
    if (res.purchaseOrderNo) this.poNo.set(res.purchaseOrderNo);
    if (res.status !== undefined) this.status.set(res.status);
    if (isNew) {
      this.location.replaceState(`/main/purchase-order/${this.typePo()}/${res.id}`);
    }
  }

  private buildHeaderPayload(): Partial<PurchaseOrder> {
    return {
      id: this.poId(),
      purchaseOrderNo: this.poNo(),
      purchaseOrderDate: DateApiUtil.toIsoWib(this.poDate()),
      supplierId: Number(this.supplierId()),
      typePo: this.typePo(),
      note: this.note().trim(),
      isTax: this.isTax(),
      tax: 0,
      total: this.total(),
      grandTotal: this.grandTotal(),
      status: this.status() || 10,
    };
  }

  saveHeader(silent = false): void {
    if (!this.supplierId()) {
      this.toast.warning('Supplier Belum Dipilih', 'Silakan pilih Supplier terlebih dahulu.');
      return;
    }

    this.busy.set(true);
    this.poService
      .saveHeader(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00' || res?.id) {
            this.applySaveResult(res);
            if (!silent) {
              this.toast.success('PO Tersimpan', `Draft ${res.purchaseOrderNo || ''} tersimpan.`);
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
      this.uomOptions.set([]);
      this.selectedUomId.set(0);
      this.baseSmallPrice.set(0);
      return;
    }

    const opts: UomOption[] = [];
    if (product.bigUomId && product.bigUom?.name) {
      opts.push({
        id: product.bigUomId,
        name: `${product.bigUom.name} [${product.qtyUom || 1} ${product.smallUom?.name || ''}]`,
        qtyFactor: product.qtyUom || 1,
        isBig: true,
      });
    }
    if (product.smallUomId && product.smallUom?.name) {
      opts.push({
        id: product.smallUomId,
        name: product.smallUom.name,
        qtyFactor: 1,
        isBig: false,
      });
    }
    this.uomOptions.set(opts);
    this.selectedUomId.set(opts[0]?.id ?? product.smallUomId ?? 0);
    this.qtyAdded.set(1);
    // Per business rule in apotik_fe ("disc nya ga di ambil 16 JUNI"), disc defaults to 0
    this.discAdded.set(0);

    // Fetch last purchase price
    this.baseSmallPrice.set(Number(product.hpp) || 0);
    this.poService.getLastPrice(product.id).subscribe({
      next: (lp) => {
        const resolved = lp?.price || lp?.hpp || product.hpp || 0;
        this.baseSmallPrice.set(Number(resolved));
      },
    });
  }

  addItem(): void {
    const prod = this.selectedProduct();
    const uom = this.selectedUomOption();
    const qty = Number(this.qtyAdded());
    const disc = Number(this.discAdded()) || 0;

    if (!prod) {
      this.toast.warning('Produk Belum Dipilih', 'Pilih obat dari daftar pencarian terlebih dahulu.');
      return;
    }
    if (!uom) {
      this.toast.warning('Satuan Belum Dipilih', 'Pilih satuan pemesanan.');
      return;
    }
    if (isNaN(qty) || qty <= 0) {
      this.toast.warning('Qty Tidak Valid', 'Jumlah pesan harus lebih besar dari 0.');
      return;
    }
    if (disc < 0 || disc > 100) {
      this.toast.warning('Diskon Tidak Valid', 'Diskon harus antara 0% sampai 100%.');
      return;
    }

    // Auto-create header first if PO hasn't been saved yet
    if (this.poId() === 0) {
      if (!this.supplierId()) {
        this.toast.warning('Supplier Belum Dipilih', 'Pilih Supplier terlebih dahulu sebelum menambah item.');
        return;
      }
      this.addingItem.set(true);
      this.poService.saveHeader(this.buildHeaderPayload()).subscribe({
        next: (hdr) => {
          if (hdr?.id) {
            this.applySaveResult(hdr);
            this.submitDetailItem(prod, uom, qty, disc);
          } else {
            this.addingItem.set(false);
            this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat header PO.');
          }
        },
        error: () => this.addingItem.set(false),
      });
      return;
    }

    this.addingItem.set(true);
    this.submitDetailItem(prod, uom, qty, disc);
  }

  private submitDetailItem(prod: Product, uom: UomOption, poQty: number, disc1: number): void {
    const poPrice = this.displayUnitPrice();
    this.poService
      .addDetail({
        id: 0,
        purchaseOrderId: this.poId(),
        productId: prod.id,
        qty: poQty * uom.qtyFactor,
        price: this.baseSmallPrice(),
        disc1,
        disc2: 0,
        uomId: prod.smallUomId,
        poUomId: uom.id,
        poUomQty: uom.qtyFactor,
        poQty,
        poPrice,
      })
      .pipe(finalize(() => this.addingItem.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.productPicker()?.clear(true);
            this.qtyAdded.set(1);
            this.discAdded.set(0);
            this.reloadDetailsAndTotal(1);
          } else {
            this.toast.error('Gagal Menambah Item', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  reloadDetailsAndTotal(page = this.detailPage()): void {
    const id = this.poId();
    if (!id) return;
    forkJoin({
      header: this.poService.findById(id),
      details: this.poService.getDetails(id, page, this.detailPageSize),
    }).subscribe({
      next: ({ header, details }) => {
        this.total.set(Number(header?.total) || 0);
        this.details.set(details?.contents ?? []);
        this.detailTotal.set(details?.totalRow ?? 0);
        this.detailPage.set(page);
      },
    });
  }

  openEditDetail(detail: PurchaseOrderDetail): void {
    this.editingDetail.set(detail);
    const prod = detail.product;
    const opts: UomOption[] = [];
    if (prod?.bigUomId && prod.bigUom?.name) {
      opts.push({
        id: prod.bigUomId,
        name: `${prod.bigUom.name} [${prod.qtyUom || 1} ${prod.smallUom?.name || ''}]`,
        qtyFactor: prod.qtyUom || 1,
        isBig: true,
      });
    }
    if (prod?.smallUomId && prod.smallUom?.name) {
      opts.push({
        id: prod.smallUomId,
        name: prod.smallUom.name,
        qtyFactor: 1,
        isBig: false,
      });
    }
    this.editUomOptions.set(opts);
    this.editUomId.set(detail.poUomId || prod?.smallUomId || 0);
    this.editPoQty.set(detail.poQty || detail.qty || 1);
    this.editPoPrice.set(detail.poPrice || detail.price || 0);
    this.editDisc1.set(detail.disc1 || 0);
    this.editModalVisible.set(true);
  }

  onEditUomChange(nextUomId: number): void {
    const prevOpt = this.editUomOptions().find((u) => u.id === Number(this.editUomId()));
    const nextOpt = this.editUomOptions().find((u) => u.id === Number(nextUomId));
    this.editUomId.set(Number(nextUomId));

    if (prevOpt && nextOpt && prevOpt.id !== nextOpt.id) {
      const smallPrice = this.editPoPrice() / Math.max(1, prevOpt.qtyFactor);
      this.editPoPrice.set(Math.round(smallPrice * nextOpt.qtyFactor));
    }
  }

  saveEditDetail(): void {
    const detail = this.editingDetail();
    if (!detail) return;
    const uom = this.editUomOptions().find((u) => u.id === Number(this.editUomId()));
    const poQty = Number(this.editPoQty());
    const poPrice = Number(this.editPoPrice());
    const disc1 = Number(this.editDisc1()) || 0;

    if (!uom || poQty <= 0 || poPrice < 0 || disc1 < 0 || disc1 > 100) {
      this.toast.warning('Input Tidak Valid', 'Pastikan Qty > 0, Harga >= 0, dan Diskon 0–100%.');
      return;
    }

    const smallPrice = Math.round(poPrice / Math.max(1, uom.qtyFactor));
    this.savingDetail.set(true);
    this.poService
      .updateDetail({
        id: detail.id,
        purchaseOrderId: detail.purchaseOrderId,
        productId: detail.productId,
        qty: poQty * uom.qtyFactor,
        price: smallPrice,
        disc1,
        disc2: detail.disc2 ?? 0,
        uomId: detail.product?.smallUomId ?? detail.uomId,
        poUomId: uom.id,
        poUomQty: uom.qtyFactor,
        poQty,
        poPrice,
      })
      .pipe(finalize(() => this.savingDetail.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Item Diperbarui', 'Detail item PO berhasil diubah.');
            this.editModalVisible.set(false);
            this.reloadDetailsAndTotal();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal mengubah item.');
          }
        },
      });
  }

  async deleteDetail(detail: PurchaseOrderDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Item PO',
      message: `Hapus "${detail.product?.name}" dari Purchase Order ini?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.poService.deleteDetail(detail.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Item Dihapus', 'Item berhasil dihapus dari PO.');
          this.reloadDetailsAndTotal(1);
        } else {
          this.toast.error('Gagal Menghapus', res?.errDesc || 'Terjadi kesalahan.');
        }
      },
    });
  }

  async submitPo(): Promise<void> {
    if (!this.poId() || this.detailTotal() === 0) {
      this.toast.warning('PO Belum Lengkap', 'Tambahkan minimal 1 item obat sebelum Submit.');
      return;
    }
    if (!this.supplierId()) {
      this.toast.warning('Supplier Kosong', 'Pilih Supplier terlebih dahulu.');
      return;
    }

    const ok = await this.confirmDialog.confirm({
      title: 'Submit Purchase Order',
      message: `Submit PO ${this.poNo()}? Setelah disubmit, PO siap dicetak dan ditarik ke Receiving.`,
      confirmLabel: 'Ya, Submit PO',
      variant: 'primary',
    });
    if (!ok) return;

    this.busy.set(true);
    this.poService
      .approve(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('PO Disubmit', `Purchase Order ${this.poNo()} berhasil disubmit.`);
            this.loadExistingPo(this.poId());
          } else {
            this.toast.error('Gagal Submit', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  async cancelSubmitPo(): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Batalkan Submit (Kembalikan ke Draft)',
      message: `Kembalikan PO ${this.poNo()} ke status Outstanding agar dapat diedit kembali?`,
      confirmLabel: 'Ya, Kembalikan',
      variant: 'warning',
    });
    if (!ok) return;

    this.busy.set(true);
    this.poService
      .cancelSubmit(this.poId())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Submit Dibatalkan', 'PO kembali ke status Outstanding.');
            this.loadExistingPo(this.poId());
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Tidak dapat membatalkan submit PO.');
          }
        },
      });
  }

  async rejectPo(): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Batalkan Purchase Order',
      message: `Batalkan (Cancel) PO ${this.poNo()} secara permanen?`,
      confirmLabel: 'Ya, Batalkan PO',
      variant: 'danger',
    });
    if (!ok) return;

    this.busy.set(true);
    this.poService
      .reject(this.poId())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('PO Dibatalkan', `PO ${this.poNo()} telah dibatalkan.`);
            this.backToList();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Tidak dapat membatalkan PO.');
          }
        },
      });
  }

  printPdf(): void {
    if (!this.poId()) return;
    this.poService.printPdf(this.poId()).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  getLineTotal(d: PurchaseOrderDetail): number {
    const gross = (Number(d.poPrice) || Number(d.price) || 0) * (Number(d.poQty) || Number(d.qty) || 0);
    const afterDisc1 = gross - (gross * (Number(d.disc1) || 0)) / 100;
    const afterDisc2 = afterDisc1 - (afterDisc1 * (Number(d.disc2) || 0)) / 100;
    return Math.round(afterDisc2);
  }

  getTypePoLabel(): string {
    if (this.typePo() === '1') return 'PO Prekursor';
    if (this.typePo() === '2') return 'PO OOT';
    return 'PO Standar';
  }

  backToList(): void {
    this.router.navigate(['/main/purchase-order']);
  }
}

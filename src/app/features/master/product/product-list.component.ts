import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideDownload,
  LucidePlus,
  LucideRotateCcw,
  LucideSearch,
  LucideSlidersHorizontal,
  LucideUpload,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { AuthService } from '../../../core/auth/auth.service';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { FileDownloadUtil } from '../../../core/api/file-download.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { Lookup } from '../../admin/lookup/lookup.model';
import { LookupService } from '../../admin/lookup/lookup.service';
import { Brand, ProductGroup } from '../master-basic.models';
import { ProductGroupService } from '../product-group/product-group.service';
import { BrandService } from '../brand/brand.service';
import { Product } from './product.model';
import { ProductService } from './product.service';

interface ColumnConfig {
  key: string;
  label: string;
  visible: boolean;
}

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    OverlayModule,
    AppDialogComponent,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    AppActionMenuComponent,
    LucidePlus,
    LucideSearch,
    LucideRotateCcw,
    LucideDownload,
    LucideUpload,
    LucideSlidersHorizontal,
  ],
  templateUrl: './product-list.component.html',
})
export class ProductListComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly productGroupService = inject(ProductGroupService);
  private readonly brandService = inject(BrandService);
  private readonly lookupService = inject(LookupService);
  private readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly popoverPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 },
  ];

  readonly items = signal<Product[]>([]);
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly loadingModal = signal(false);
  readonly saving = signal(false);

  // Reference dropdowns (loaded once, never wiped on save!)
  readonly productGroups = signal<ProductGroup[]>([]);
  readonly brands = signal<Brand[]>([]);
  readonly uoms = signal<Lookup[]>([]);

  // Filters & paging
  readonly searchName = signal('');
  readonly searchCode = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  // Custom column visibility
  readonly columnMenuOpen = signal(false);
  readonly columns = signal<ColumnConfig[]>([
    { key: 'status', label: 'Status', visible: true },
    { key: 'code', label: 'Kode', visible: true },
    { key: 'name', label: 'Nama & Komposisi', visible: true },
    { key: 'sediaan', label: 'Sediaan', visible: true },
    { key: 'uom', label: 'Satuan / Konversi', visible: true },
    { key: 'price', label: 'HPP / Harga Jual', visible: true },
    { key: 'tipePo', label: 'Tipe PO', visible: true },
    { key: 'updated', label: 'Last Update', visible: true },
  ]);

  // Modal state
  readonly dialogVisible = signal(false);
  readonly editingProduct = signal<Product | null>(null);
  readonly currentHpp = signal<number>(0);

  readonly form = this.fb.nonNullable.group({
    id: [0],
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required, Validators.maxLength(250)]],
    productGroupId: [0, [Validators.required, Validators.min(1)]],
    brandId: [0],
    plu: ['', [Validators.maxLength(100)]],
    composition: ['', [Validators.maxLength(100)]],
    sediaanId: [35],
    bigUomId: [0, [Validators.required, Validators.min(1)]],
    qtyUom: [1, [Validators.required, Validators.min(1)]],
    smallUomId: [0, [Validators.required, Validators.min(1)]],
    sellPriceType: [0], // 0 = byPrice, 1 = byPercent
    sellPrice: [0, [Validators.required, Validators.min(0)]],
    status: [1],
    tipePo: ['0'],
  });

  // Track reactive form signals for live computed sell price preview
  readonly formSellPriceType = signal<number>(0);
  readonly formSellPrice = signal<number>(0);

  readonly computedPreviewPrice = computed(() =>
    ProductService.computeEffectiveSellPrice({
      hpp: this.currentHpp(),
      sellPrice: this.formSellPrice(),
      sellPriceType: this.formSellPriceType(),
    })
  );

  ngOnInit(): void {
    this.form.controls.sellPriceType.valueChanges.subscribe((v) =>
      this.formSellPriceType.set(Number(v))
    );
    this.form.controls.sellPrice.valueChanges.subscribe((v) =>
      this.formSellPrice.set(Number(v) || 0)
    );

    this.loadReferences();
    this.loadData();
  }

  private loadReferences(): void {
    forkJoin({
      groups: this.productGroupService.filter('', 1, 10000).pipe(catchError(() => of(null))),
      brands: this.brandService.filter('', '', 1, 10000).pipe(catchError(() => of(null))),
      uoms: this.lookupService.findByGroupName('UOM').pipe(catchError(() => of(null))),
    }).subscribe(({ groups, brands, uoms }) => {
      this.productGroups.set(groups?.contents ?? []);
      this.brands.set(brands?.contents ?? []);
      this.uoms.set(uoms?.contents ?? []);
    });
  }

  loadData(): void {
    this.loading.set(true);
    this.productService
      .filter(
        { code: this.searchCode().trim(), name: this.searchName().trim() },
        this.page(),
        this.pageSize(),
        true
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

  isColumnVisible(key: string): boolean {
    return this.columns().find((c) => c.key === key)?.visible ?? true;
  }

  toggleColumn(key: string): void {
    this.columns.update((cols) =>
      cols.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c))
    );
  }

  getEffectiveSellPrice(product: Product): number {
    return ProductService.computeEffectiveSellPrice(product);
  }

  onSearch(): void {
    this.page.set(1);
    this.loadData();
  }

  onReset(): void {
    this.searchCode.set('');
    this.searchName.set('');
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

  openCreate(): void {
    this.editingProduct.set(null);
    this.currentHpp.set(0);

    const defaultGroupId = this.productGroups()[0]?.id ?? 0;
    const defaultBrandId = this.brands()[0]?.id ?? 0;
    const defaultUomId = this.uoms()[0]?.id ?? 0;
    const hasSediaan35 = this.uoms().some((u) => u.id === 35);
    const defaultSediaanId = hasSediaan35 ? 35 : defaultUomId;

    this.form.reset({
      id: 0,
      code: '',
      name: '',
      productGroupId: defaultGroupId,
      brandId: defaultBrandId,
      plu: '',
      composition: '',
      sediaanId: defaultSediaanId,
      bigUomId: defaultUomId,
      qtyUom: 1,
      smallUomId: defaultUomId,
      sellPriceType: 0,
      sellPrice: 0,
      status: 1,
      tipePo: '0',
    });
    this.formSellPriceType.set(0);
    this.formSellPrice.set(0);
    this.dialogVisible.set(true);
  }

  openEdit(product: Product): void {
    this.editingProduct.set(product);
    this.dialogVisible.set(true);
    this.loadingModal.set(true);

    // Fetch fresh record by ID just like legacy apotik_fe
    this.productService
      .findById(product.id)
      .pipe(finalize(() => this.loadingModal.set(false)))
      .subscribe({
        next: (res) => {
          const fresh = res?.contents?.[0] ?? product;
          this.patchFormFromProduct(fresh);
        },
        error: () => {
          this.patchFormFromProduct(product);
        },
      });
  }

  private patchFormFromProduct(p: Product): void {
    this.currentHpp.set(Number(p.hpp) || 0);
    const sediaanId = p.sediaanId || 35;
    const sellPriceType = Number(p.sellPriceType ?? 0);
    const sellPrice = Number(p.sellPrice ?? 0);

    this.form.reset({
      id: p.id,
      code: p.code ?? '',
      name: p.name ?? '',
      productGroupId: p.productGroupId ?? this.productGroups()[0]?.id ?? 0,
      brandId: p.brandId ?? this.brands()[0]?.id ?? 0,
      plu: p.plu ?? '',
      composition: p.composition ?? '',
      sediaanId,
      bigUomId: p.bigUomId ?? this.uoms()[0]?.id ?? 0,
      qtyUom: p.qtyUom || 1,
      smallUomId: p.smallUomId ?? this.uoms()[0]?.id ?? 0,
      sellPriceType,
      sellPrice,
      status: p.status ?? 1,
      tipePo: p.tipePo === '1' ? '1' : '0',
    });
    this.formSellPriceType.set(sellPriceType);
    this.formSellPrice.set(sellPrice);
  }

  getRowActions(product: Product): RowActionItem[] {
    return [
      {
        label: 'Edit Produk',
        action: () => this.openEdit(product),
      },
    ];
  }

  async save(): Promise<void> {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      this.toast.warning('Data Belum Lengkap', 'Pastikan Nama, Kategori, dan Satuan sudah terisi.');
      return;
    }

    const raw = this.form.getRawValue();
    const sellPriceType = Number(raw.sellPriceType);
    const sellPrice = Number(raw.sellPrice) || 0;

    // Validate >100% margin warning BEFORE saving
    if (sellPriceType === 1 && sellPrice > 100) {
      const proceedMargin = await this.confirmDialog.confirm({
        title: 'Peringatan Margin > 100%',
        message: `Persentase margin harga jual (${sellPrice}%) melebihi 100%. Apakah Anda yakin ingin melanjutkan?`,
        confirmLabel: 'Ya, Lanjutkan',
        cancelLabel: 'Periksa Lagi',
        variant: 'warning',
      });
      if (!proceedMargin) return;
    }

    const currentUser = (this.authService.currentUser() || 'USER').toUpperCase();
    const confirmed = await this.confirmDialog.confirm({
      title: 'Konfirmasi Simpan Produk',
      message: `Apakah Anda yakin untuk menyimpan data produk "${raw.name.trim()}" (${currentUser})?`,
      confirmLabel: 'Ya, Simpan',
      cancelLabel: 'Batal',
      variant: 'primary',
    });
    if (!confirmed) return;

    this.saving.set(true);
    this.productService
      .save({
        id: raw.id,
        code: raw.code,
        name: raw.name.trim(),
        plu: raw.plu.trim(),
        composition: raw.composition.trim(),
        productGroupId: Number(raw.productGroupId),
        ProductGroup: null,
        brandId: Number(raw.brandId) || this.brands()[0]?.id || 0,
        Brand: null,
        bigUomId: Number(raw.bigUomId),
        bigUom: null,
        smallUomId: Number(raw.smallUomId),
        smallUom: null,
        sediaanId: Number(raw.sediaanId) || 35,
        sediaan: null,
        qtyUom: Number(raw.qtyUom) || 1,
        hpp: this.currentHpp(),
        sellPrice,
        sellPriceType,
        status: Number(raw.status),
        tipePo: raw.tipePo === '1' ? '1' : '0',
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Berhasil', 'Data produk berhasil disimpan.');
            this.dialogVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal Menyimpan', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  exportExcel(): void {
    if (this.exporting()) return;
    this.exporting.set(true);
    this.productService
      .exportMasterProduct()
      .pipe(finalize(() => this.exporting.set(false)))
      .subscribe({
        next: (blob) => {
          const filename = `Master-Product_${DateApiUtil.toYmd()}.xlsx`;
          FileDownloadUtil.downloadExcelBlob(blob, filename);
          this.toast.success('Export Berhasil', `File ${filename} sedang diunduh.`);
        },
      });
  }
}

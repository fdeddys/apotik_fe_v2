import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  LucideArrowLeft,
  LucideDatabase,
  LucideEraser,
  LucideFileSpreadsheet,
  LucideInfo,
  LucideUpload,
} from '@lucide/angular';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import { TemplateProductRow } from '../product/product.model';
import { ProductService } from '../product/product.service';

const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2 MB

@Component({
  selector: 'app-proses-master-product',
  standalone: true,
  imports: [
    DecimalPipe,
    FormsModule,
    RouterLink,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    LucideEraser,
    LucideFileSpreadsheet,
    LucideUpload,
    LucideDatabase,
    LucideArrowLeft,
    LucideInfo,
  ],
  templateUrl: './proses-master-product.component.html',
})
export class ProsesMasterProductComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  readonly stagedRows = signal<TemplateProductRow[]>([]);
  readonly selectedFile = signal<File | null>(null);
  readonly loading = signal(false);
  readonly busyAction = signal<string>('');
  readonly showGuide = signal(true);

  // Client-side pagination so large CSVs stay snappy
  readonly page = signal(1);
  readonly pageSize = signal(25);
  readonly filterText = signal('');

  readonly filteredRows = computed(() => {
    const q = this.filterText().trim().toLowerCase();
    const list = this.stagedRows();
    if (!q) return list;
    return list.filter(
      (r) =>
        (r.code ?? '').toLowerCase().includes(q) ||
        (r.nama ?? '').toLowerCase().includes(q) ||
        (r.plu ?? '').toLowerCase().includes(q)
    );
  });

  readonly pagedRows = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.loadStagingGrid();
  }

  loadStagingGrid(): void {
    this.loading.set(true);
    this.productService
      .getTemplate()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.stagedRows.set(res?.contents ?? []);
          this.page.set(1);
        },
        error: () => this.stagedRows.set([]),
      });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (!file) {
      this.selectedFile.set(null);
      return;
    }

    if (file.size > MAX_CSV_BYTES) {
      this.toast.error('File Terlalu Besar', 'Ukuran file CSV maksimal 2 MB.');
      input.value = '';
      this.selectedFile.set(null);
      return;
    }

    this.selectedFile.set(file);
  }

  triggerFilePicker(): void {
    this.fileInput()?.nativeElement.click();
  }

  async clearStaging(): Promise<void> {
    if (this.busyAction()) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Kosongkan Data Staging',
      message: 'Seluruh baris preview di tabel staging CSV akan dihapus. Lanjutkan?',
      confirmLabel: 'Ya, Kosongkan',
      cancelLabel: 'Batal',
      variant: 'warning',
    });
    if (!ok) return;

    this.busyAction.set('clear');
    this.productService
      .clearTemplate()
      .pipe(finalize(() => this.busyAction.set('')))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.stagedRows.set([]);
            this.selectedFile.set(null);
            if (this.fileInput()?.nativeElement) {
              this.fileInput()!.nativeElement.value = '';
            }
            this.toast.success('Staging Dikosongkan', 'Data staging berhasil dibersihkan.');
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus data staging.');
          }
        },
      });
  }

  uploadToServer(): void {
    const file = this.selectedFile();
    if (!file || this.busyAction()) {
      this.toast.warning('Pilih File Dulu', 'Silakan pilih file CSV sebelum upload.');
      return;
    }

    this.busyAction.set('upload');
    this.productService
      .uploadCsv(file)
      .pipe(finalize(() => this.busyAction.set('')))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.stagedRows.set(res.contents ?? []);
            this.page.set(1);
            this.toast.success(
              'Upload Berhasil',
              `${(res.contents ?? []).length} baris berhasil dimuat ke preview staging.`
            );
          } else {
            this.toast.error('Upload Gagal', res?.errDesc || 'Format CSV tidak valid.');
          }
        },
      });
  }

  async processToDatabase(): Promise<void> {
    if (this.stagedRows().length === 0 || this.busyAction()) return;

    const ok = await this.confirmDialog.confirm({
      title: 'Proses Update ke Database Master',
      message: `Sebanyak ${this.stagedRows().length} data produk di staging akan menimpa Nama, PLU, Harga Jual, dan Status pada tabel Master Produk. Pastikan data preview sudah benar. Lanjutkan?`,
      confirmLabel: 'Ya, Proses ke Database',
      cancelLabel: 'Periksa Lagi',
      variant: 'danger',
    });
    if (!ok) return;

    this.busyAction.set('process');
    this.productService
      .processUpdate()
      .pipe(finalize(() => this.busyAction.set('')))
      .subscribe({
        next: (res) => {
          // Fixed legacy bug: non-'00' errCode MUST show error, NOT success!
          if (res?.errCode === '00') {
            this.toast.success(
              'Update Massal Selesai',
              res.errDesc || 'Data master produk berhasil diperbarui.'
            );
            this.loadStagingGrid();
          } else {
            this.toast.error(
              'Proses Gagal',
              res?.errDesc || 'Terjadi kesalahan saat memproses ke database.'
            );
          }
        },
      });
  }
}

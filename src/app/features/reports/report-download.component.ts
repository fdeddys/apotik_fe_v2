import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import {
  LucideCalendar,
  LucideCheckCircle2,
  LucideDownload,
  LucideFileSpreadsheet,
} from '@lucide/angular';
import { DateApiUtil } from '../../core/api/date-api.util';
import { FileDownloadUtil } from '../../core/api/file-download.util';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ReportEndpointKey, ReportService } from './report.service';

interface ReportMeta {
  endpoint: ReportEndpointKey;
  title: string;
  subtitle: string;
  filePrefix: string;
  columns: string[];
}

interface DownloadLogEntry {
  filename: string;
  range: string;
  at: Date;
}

const REPORT_META_MAP: Record<ReportEndpointKey, ReportMeta> = {
  'payment-cash': {
    endpoint: 'payment-cash',
    title: 'Laporan Pembayaran Tunai (Kasir)',
    subtitle: 'Rekap pelunasan transaksi Direct Sales / POS berdasarkan metode bayar, PPN, dan kasir.',
    filePrefix: 'Laporan_Pembayaran_Tunai',
    columns: [
      'Metode Bayar',
      'No. Pembayaran',
      'Tgl Pembayaran',
      'No. Sales Order',
      'Tgl Order',
      'Total Order',
      'PPN',
      'Total Bayar',
      'Last Update & User',
    ],
  },
  'payment-sales': {
    endpoint: 'payment-sales',
    title: 'Laporan Penjualan Detail',
    subtitle: 'Rincian penjualan per item obat lengkap dengan pelanggan, status, qty, satuan, harga & diskon.',
    filePrefix: 'Laporan_Penjualan',
    columns: [
      'Tgl Order',
      'No. Sales Order',
      'Nama Pelanggan',
      'Status',
      'PLU / Kode Obat',
      'Nama Obat',
      'Qty',
      'Satuan',
      'Harga',
      'Diskon',
    ],
  },
  'payment-supplier': {
    endpoint: 'payment-supplier',
    title: 'Laporan Pembayaran Supplier (PBF)',
    subtitle: 'Rekap pelunasan hutang penerimaan barang (Receiving) ke supplier / PBF pada periode tertentu.',
    filePrefix: 'Laporan_Pembayaran_Supplier',
    columns: [
      'No. Pembayaran',
      'Tgl Pembayaran',
      'Nama Supplier',
      'Metode Bayar',
      'No. Referensi',
      'No. Receiving',
      'Tgl Receiving',
      'Status',
      'Grand Total',
    ],
  },
};

@Component({
  selector: 'app-report-download',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    LucideFileSpreadsheet,
    LucideDownload,
    LucideCalendar,
    LucideCheckCircle2,
  ],
  template: `
    <div class="space-y-6">
      <!-- Main Generator Card -->
      <section class="app-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div class="flex items-start gap-3">
            <div
              class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style="background: color-mix(in srgb, var(--brand-primary) 12%, white); color: var(--brand-primary)"
            >
              <svg lucideFileSpreadsheet [size]="22"></svg>
            </div>
            <div>
              <h2 class="text-base font-bold text-slate-800 m-0">{{ meta().title }}</h2>
              <p class="text-xs text-slate-500 mt-1 m-0">{{ meta().subtitle }}</p>
            </div>
          </div>

          <span class="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
            Format Excel (.xlsx)
          </span>
        </div>

        <form (ngSubmit)="downloadReport()" class="pt-5 space-y-5">
          <!-- Quick Date Presets -->
          <div class="space-y-2">
            <div class="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <svg lucideCalendar [size]="14"></svg>
              <span>Pilih Periode Cepat</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              @for (p of presets; track p.key) {
                <button
                  type="button"
                  (click)="applyPreset(p.key)"
                  class="px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer"
                  [class.bg-slate-900]="activePreset() === p.key"
                  [class.text-white]="activePreset() === p.key"
                  [class.border-slate-900]="activePreset() === p.key"
                  [class.bg-white]="activePreset() !== p.key"
                  [class.text-slate-600]="activePreset() !== p.key"
                  [class.border-slate-200]="activePreset() !== p.key"
                  [class.hover:bg-slate-50]="activePreset() !== p.key"
                >
                  {{ p.label }}
                </button>
              }
            </div>
          </div>

          <!-- Date Range Inputs -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">
                Tanggal Awal <span class="text-rose-500">*</span>
              </label>
              <input
                type="date"
                name="startDate"
                [ngModel]="startDate()"
                (ngModelChange)="startDate.set($event); activePreset.set('custom')"
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">
                Tanggal Akhir <span class="text-rose-500">*</span>
              </label>
              <input
                type="date"
                name="endDate"
                [ngModel]="endDate()"
                (ngModelChange)="endDate.set($event); activePreset.set('custom')"
                class="app-input"
              />
            </div>

            <div>
              <button
                type="submit"
                [disabled]="downloading() || isDateRangeInvalid()"
                class="btn-brand-gradient w-full !h-10 inline-flex items-center justify-center gap-2 text-xs disabled:opacity-45"
              >
                <svg lucideDownload [size]="16"></svg>
                <span>{{ downloading() ? 'Menyiapkan File Excel...' : 'Download Laporan Excel' }}</span>
              </button>
            </div>
          </div>

          @if (isDateRangeInvalid()) {
            <div class="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-700">
              Tanggal Awal tidak boleh lebih besar dari Tanggal Akhir.
            </div>
          }
        </form>
      </section>

      <!-- Included Columns Info Card -->
      <section class="app-card p-6">
        <h3 class="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
          Kolom Data pada File Excel
        </h3>
        <div class="flex flex-wrap gap-2">
          @for (col of meta().columns; track col) {
            <span class="inline-flex px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
              {{ col }}
            </span>
          }
        </div>
      </section>

      <!-- Session Download History -->
      @if (downloadLogs().length > 0) {
        <section class="app-card p-6">
          <h3 class="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
            Riwayat Unduhan Sesi Ini
          </h3>
          <div class="space-y-2">
            @for (log of downloadLogs(); track log.at.getTime()) {
              <div class="flex items-center justify-between gap-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-4 py-2.5 text-xs">
                <div class="flex items-center gap-2.5 min-w-0">
                  <svg lucideCheckCircle2 [size]="16" class="text-emerald-600 shrink-0"></svg>
                  <span class="font-mono font-semibold text-slate-800 truncate">{{ log.filename }}</span>
                </div>
                <div class="text-[11px] text-slate-500 whitespace-nowrap">
                  Periode {{ log.range }} · {{ log.at | date: 'HH:mm:ss' }}
                </div>
              </div>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class ReportDownloadComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly reportService = inject(ReportService);
  private readonly toast = inject(ToastService);

  readonly presets = [
    { key: 'today', label: 'Hari Ini' },
    { key: 'yesterday', label: 'Kemarin' },
    { key: 'last7', label: '7 Hari Terakhir' },
    { key: 'thisMonth', label: 'Bulan Ini' },
    { key: 'lastMonth', label: 'Bulan Lalu' },
  ] as const;

  readonly reportKey = signal<ReportEndpointKey>('payment-cash');
  readonly meta = computed(() => REPORT_META_MAP[this.reportKey()]);

  readonly startDate = signal(DateApiUtil.toYmd());
  readonly endDate = signal(DateApiUtil.toYmd());
  readonly activePreset = signal<string>('today');
  readonly downloading = signal(false);
  readonly downloadLogs = signal<DownloadLogEntry[]>([]);

  readonly isDateRangeInvalid = computed(() => {
    const s = this.startDate();
    const e = this.endDate();
    return !s || !e || s > e;
  });

  ngOnInit(): void {
    const key = (this.route.snapshot.data['reportType'] as ReportEndpointKey) || 'payment-cash';
    this.reportKey.set(key);
  }

  applyPreset(preset: 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'lastMonth'): void {
    this.activePreset.set(preset);
    const now = new Date();

    if (preset === 'today') {
      const ymd = DateApiUtil.toYmd(now);
      this.startDate.set(ymd);
      this.endDate.set(ymd);
    } else if (preset === 'yesterday') {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const ymd = DateApiUtil.toYmd(y);
      this.startDate.set(ymd);
      this.endDate.set(ymd);
    } else if (preset === 'last7') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      this.startDate.set(DateApiUtil.toYmd(start));
      this.endDate.set(DateApiUtil.toYmd(now));
    } else if (preset === 'thisMonth') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      this.startDate.set(DateApiUtil.toYmd(start));
      this.endDate.set(DateApiUtil.toYmd(now));
    } else if (preset === 'lastMonth') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      this.startDate.set(DateApiUtil.toYmd(start));
      this.endDate.set(DateApiUtil.toYmd(end));
    }
  }

  downloadReport(): void {
    if (this.downloading() || this.isDateRangeInvalid()) {
      this.toast.warning('Periode Tidak Valid', 'Pastikan Tanggal Awal <= Tanggal Akhir.');
      return;
    }

    const start = this.startDate();
    const end = this.endDate();
    const m = this.meta();
    const filename = `${m.filePrefix}_${start}_sd_${end}.xlsx`;

    this.downloading.set(true);
    this.reportService
      .downloadExcel(m.endpoint, start, end)
      .pipe(finalize(() => this.downloading.set(false)))
      .subscribe({
        next: (blob) => {
          FileDownloadUtil.downloadExcelBlob(blob, filename);
          this.toast.success('Laporan Siap', `File ${filename} berhasil diunduh.`);
          this.downloadLogs.update((logs) => [
            { filename, range: `${start} s/d ${end}`, at: new Date() },
            ...logs.slice(0, 4),
          ]);
        },
        error: () => {
          this.toast.error('Gagal Mengunduh', 'Tidak dapat membuat file laporan Excel.');
        },
      });
  }
}

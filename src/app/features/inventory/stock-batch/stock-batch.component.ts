import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  LucideCalendarClock,
  LucideRotateCcw,
  LucideSearch,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { ReceiveDetail } from '../../purchasing/receiving/receiving.model';
import { StockBatchService } from './stock-batch.service';

interface ExpiryInfo {
  label: string;
  sublabel: string;
  badgeClass: string;
}

@Component({
  selector: 'app-stock-batch',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppPaginationComponent,
    LucideCalendarClock,
    LucideSearch,
    LucideRotateCcw,
  ],
  template: `
    <div class="space-y-6">
      <!-- Filter Card -->
      <section class="app-card p-6">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div class="flex items-center gap-2">
            <svg lucideCalendarClock [size]="18" style="color: var(--brand-primary)"></svg>
            <h2 class="text-base font-bold text-slate-800 m-0">Pencarian Batch & Expired Date (ED)</h2>
          </div>

          <!-- Quick Expiry Presets -->
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              (click)="applyPreset('all')"
              class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition"
              [class.bg-slate-800]="activePreset() === 'all'"
              [class.text-white]="activePreset() === 'all'"
              [class.border-slate-800]="activePreset() === 'all'"
              [class.bg-white]="activePreset() !== 'all'"
              [class.text-slate-600]="activePreset() !== 'all'"
              [class.border-slate-200]="activePreset() !== 'all'"
            >
              Semua ED
            </button>
            <button
              type="button"
              (click)="applyPreset('expired')"
              class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition"
              [class.bg-rose-600]="activePreset() === 'expired'"
              [class.text-white]="activePreset() === 'expired'"
              [class.border-rose-600]="activePreset() === 'expired'"
              [class.bg-rose-50]="activePreset() !== 'expired'"
              [class.text-rose-700]="activePreset() !== 'expired'"
              [class.border-rose-200]="activePreset() !== 'expired'"
            >
              Sudah Expired
            </button>
            <button
              type="button"
              (click)="applyPreset('90d')"
              class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition"
              [class.bg-amber-600]="activePreset() === '90d'"
              [class.text-white]="activePreset() === '90d'"
              [class.border-amber-600]="activePreset() === '90d'"
              [class.bg-amber-50]="activePreset() !== '90d'"
              [class.text-amber-800]="activePreset() !== '90d'"
              [class.border-amber-200]="activePreset() !== '90d'"
            >
              ≤ 90 Hari
            </button>
            <button
              type="button"
              (click)="applyPreset('180d')"
              class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition"
              [class.bg-sky-600]="activePreset() === '180d'"
              [class.text-white]="activePreset() === '180d'"
              [class.border-sky-600]="activePreset() === '180d'"
              [class.bg-sky-50]="activePreset() !== '180d'"
              [class.text-sky-700]="activePreset() !== '180d'"
              [class.border-sky-200]="activePreset() !== '180d'"
            >
              ≤ 180 Hari
            </button>
          </div>
        </div>

        <form (ngSubmit)="onSearch()" class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Nama Produk / Obat</label>
              <input
                type="text"
                name="productName"
                [ngModel]="productName()"
                (ngModelChange)="productName.set($event)"
                placeholder="Cari nama obat..."
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">No. Batch</label>
              <input
                type="text"
                name="batch"
                [ngModel]="batch()"
                (ngModelChange)="batch.set($event)"
                placeholder="Cari nomor batch..."
                class="app-input font-mono"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">ED Awal</label>
              <input
                type="date"
                name="expiredStart"
                [ngModel]="expiredStart()"
                (ngModelChange)="expiredStart.set($event); activePreset.set('custom')"
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">ED Akhir</label>
              <input
                type="date"
                name="expiredEnd"
                [ngModel]="expiredEnd()"
                (ngModelChange)="expiredEnd.set($event); activePreset.set('custom')"
                class="app-input"
              />
            </div>
          </div>

          <div class="flex items-center gap-2.5">
            <button type="submit" class="btn-brand-gradient inline-flex items-center gap-2 text-xs">
              <svg lucideSearch [size]="15"></svg>
              <span>Cari Batch</span>
            </button>
            <button type="button" (click)="onReset()" class="btn-secondary-outline">
              <svg lucideRotateCcw [size]="14"></svg>
              <span>Reset Filter</span>
            </button>
          </div>
        </form>
      </section>

      <!-- Table Card -->
      <section class="app-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="text-base font-bold text-slate-800 m-0">Daftar Batch & Tanggal Kadaluarsa</h2>
            <p class="text-xs text-slate-400 mt-0.5">
              Sumber data berasal dari pencatatan penerimaan barang (Receiving)
            </p>
          </div>

          <div class="flex items-center gap-2 text-xs text-slate-600">
            <span>Show</span>
            <select
              class="app-select !w-20 !h-9"
              [ngModel]="pageSize()"
              (ngModelChange)="onPageSizeChange($event)"
            >
              @for (size of pageSizeOptions; track size) {
                <option [ngValue]="size">{{ size }}</option>
              }
            </select>
            <span>entries</span>
          </div>
        </div>

        <div class="overflow-x-auto rounded-xl border border-slate-200/70">
          <table class="app-table min-w-[60rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-36">Status ED</th>
                <th class="w-36">No. Batch</th>
                <th class="w-32">Expired Date</th>
                <th>Produk / Obat</th>
                <th class="w-28 !text-right">Qty Terima</th>
                <th class="w-32 !text-right">Harga Beli</th>
                <th class="w-36">Last Update</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (r of [1, 2, 3, 4, 5]; track r) {
                  <tr><td colspan="8"><div class="h-7 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
                }
              } @else {
                @for (item of items(); track item.id; let i = $index) {
                  @let exp = getExpiryInfo(item.ed);
                  <tr>
                    <td class="text-center text-slate-500 font-medium">
                      {{ (page() - 1) * pageSize() + i + 1 }}
                    </td>
                    <td>
                      <span
                        class="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                        [class]="exp.badgeClass"
                      >
                        {{ exp.label }}
                      </span>
                      @if (exp.sublabel) {
                        <div class="text-[10px] text-slate-400 mt-0.5">{{ exp.sublabel }}</div>
                      }
                    </td>
                    <td class="font-mono text-xs font-bold text-slate-800">
                      {{ item.batchNo || '-' }}
                    </td>
                    <td class="font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {{ formatEd(item.ed) }}
                    </td>
                    <td>
                      <div class="font-semibold text-slate-800">{{ item.product?.name || '-' }}</div>
                      <div class="text-[11px] text-slate-400 font-mono">{{ item.product?.code || '' }}</div>
                    </td>
                    <td class="text-right font-bold text-slate-800 whitespace-nowrap">
                      {{ item.qty | number: '1.0-0' }}
                      <span class="text-[11px] font-normal text-slate-400">
                        {{ item.uom?.name || item.product?.smallUom?.name || '' }}
                      </span>
                    </td>
                    <td class="text-right font-mono text-xs text-slate-700">
                      Rp {{ (item.price || 0) | number: '1.0-0' }}
                    </td>
                    <td>
                      <div class="text-xs text-slate-700">{{ item.product?.lastUpdateBy || '-' }}</div>
                      <div class="text-[11px] text-slate-400">
                        {{ item.ed ? (item.ed.substring(0, 10) | date: 'dd MMM yyyy') : '-' }}
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="text-center py-10 text-slate-400">
                      Tidak ditemukan data batch / expired date yang sesuai filter.
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [page]="page()"
          [pageSize]="pageSize()"
          [totalItems]="totalItems()"
          (pageChange)="onPageChange($event)"
        />
      </section>
    </div>
  `,
})
export class StockBatchComponent implements OnInit {
  private readonly service = inject(StockBatchService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<ReceiveDetail[]>([]);
  readonly loading = signal(false);

  readonly productName = signal('');
  readonly batch = signal('');
  readonly expiredStart = signal('');
  readonly expiredEnd = signal('');
  readonly activePreset = signal<'all' | 'expired' | '90d' | '180d' | 'custom'>('all');

  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  ngOnInit(): void {
    this.loadData();
  }

  applyPreset(preset: 'all' | 'expired' | '90d' | '180d'): void {
    this.activePreset.set(preset);
    const today = new Date();
    const todayYmd = DateApiUtil.toYmd(today);

    if (preset === 'all') {
      this.expiredStart.set('');
      this.expiredEnd.set('');
    } else if (preset === 'expired') {
      this.expiredStart.set('2000-01-01');
      this.expiredEnd.set(todayYmd);
    } else if (preset === '90d') {
      const end = new Date(today);
      end.setDate(end.getDate() + 90);
      this.expiredStart.set(todayYmd);
      this.expiredEnd.set(DateApiUtil.toYmd(end));
    } else if (preset === '180d') {
      const end = new Date(today);
      end.setDate(end.getDate() + 180);
      this.expiredStart.set(todayYmd);
      this.expiredEnd.set(DateApiUtil.toYmd(end));
    }

    this.page.set(1);
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.service
      .search(
        {
          productName: this.productName().trim(),
          batch: this.batch().trim(),
          expiredStart: this.expiredStart(),
          expiredEnd: this.expiredEnd(),
        },
        this.page(),
        this.pageSize()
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

  onSearch(): void {
    this.page.set(1);
    this.loadData();
  }

  onReset(): void {
    this.productName.set('');
    this.batch.set('');
    this.expiredStart.set('');
    this.expiredEnd.set('');
    this.activePreset.set('all');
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

  formatEd(ed?: string): string {
    const clean = DateApiUtil.parseToYmd(ed);
    return clean || '-';
  }

  getExpiryInfo(ed?: string): ExpiryInfo {
    const ymd = DateApiUtil.parseToYmd(ed);
    if (!ymd) {
      return {
        label: 'Tanpa ED',
        sublabel: '',
        badgeClass: 'bg-slate-100 text-slate-500',
      };
    }

    const expDate = new Date(`${ymd}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return {
        label: 'EXPIRED',
        sublabel: `Lewat ${Math.abs(diffDays)} hari`,
        badgeClass: 'bg-rose-100 text-rose-700',
      };
    }
    if (diffDays === 0) {
      return {
        label: 'EXPIRED HARI INI',
        sublabel: '0 hari tersisa',
        badgeClass: 'bg-rose-100 text-rose-700',
      };
    }
    if (diffDays <= 30) {
      return {
        label: 'Kritis ≤ 30 Hr',
        sublabel: `Sisa ${diffDays} hari`,
        badgeClass: 'bg-orange-100 text-orange-800',
      };
    }
    if (diffDays <= 90) {
      return {
        label: 'Peringatan ≤ 90 Hr',
        sublabel: `Sisa ${diffDays} hari`,
        badgeClass: 'bg-amber-100 text-amber-800',
      };
    }
    return {
      label: 'Aman',
      sublabel: `Sisa ${diffDays} hari`,
      badgeClass: 'bg-emerald-100 text-emerald-700',
    };
  }
}

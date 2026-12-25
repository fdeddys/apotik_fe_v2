import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { LucidePlus, LucideRotateCcw, LucideSearch } from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { FileDownloadUtil } from '../../../core/api/file-download.util';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { Adjustment, AdjustmentService } from './adjustment.service';

const ADJ_FILTER_KEY = 'apotik_v2_adjustment_filter';

@Component({
  selector: 'app-adjustment-list',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    AppActionMenuComponent,
    LucidePlus,
    LucideSearch,
    LucideRotateCcw,
  ],
  template: `
    <div class="space-y-6">
      <section class="app-card p-6">
        <h2 class="text-base font-bold text-slate-800 mb-4">Filter Stock Adjustment</h2>
        <form (ngSubmit)="onSearch()" class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">No. Adjustment (AJ)</label>
              <input
                type="text"
                name="adjNo"
                [ngModel]="adjNo()"
                (ngModelChange)="adjNo.set($event)"
                placeholder="Cari nomor AJ..."
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Awal</label>
              <input
                type="date"
                name="startDate"
                [ngModel]="startDate()"
                (ngModelChange)="startDate.set($event)"
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Akhir</label>
              <input
                type="date"
                name="endDate"
                [ngModel]="endDate()"
                (ngModelChange)="endDate.set($event)"
                class="app-input"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Status</label>
              <select
                name="status"
                class="app-select"
                [ngModel]="status()"
                (ngModelChange)="status.set($event)"
              >
                <option value="-1">Semua Status</option>
                <option value="10">Outstanding</option>
                <option value="20">Approved</option>
              </select>
            </div>
          </div>

          <div class="flex items-center gap-2.5">
            <button type="submit" class="btn-brand-gradient inline-flex items-center gap-2 text-xs">
              <svg lucideSearch [size]="15"></svg>
              <span>Cari</span>
            </button>
            <button type="button" (click)="onReset()" class="btn-secondary-outline">
              <svg lucideRotateCcw [size]="14"></svg>
              <span>Reset Filter</span>
            </button>
          </div>
        </form>
      </section>

      <section class="app-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 class="text-base font-bold text-slate-800">Daftar Penyesuaian Stok (Adjustment)</h2>
            <p class="text-xs text-slate-400 mt-0.5">
              Penambahan (+) atau pengurangan (-) stok koreksi per gudang
            </p>
          </div>
          <button
            type="button"
            (click)="createNew()"
            class="btn-brand-gradient inline-flex items-center gap-2 text-xs self-start sm:self-auto"
          >
            <svg lucidePlus [size]="16"></svg>
            <span>Buat Adjustment</span>
          </button>
        </div>

        <div class="flex items-center gap-2 text-xs text-slate-600 mb-4">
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

        <div class="overflow-x-auto rounded-xl border border-slate-200/70">
          <table class="app-table min-w-[56rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-28">Action</th>
                <th class="w-32">Status</th>
                <th>No. Adjustment</th>
                <th class="w-32">Tanggal</th>
                <th>Catatan</th>
                <th class="w-36 !text-right">Total Nilai (HPP)</th>
                <th class="w-36">Last Update</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (r of [1, 2, 3, 4]; track r) {
                  <tr><td colspan="8"><div class="h-7 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
                }
              } @else {
                @for (item of items(); track item.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500 font-medium">
                      {{ (page() - 1) * pageSize() + i + 1 }}
                    </td>
                    <td><app-action-menu [items]="getRowActions(item)" /></td>
                    <td><app-status-badge [status]="item.status" /></td>
                    <td>
                      <button
                        type="button"
                        (click)="openDetail(item)"
                        class="font-mono text-xs font-bold hover:underline cursor-pointer text-left"
                        style="color: var(--brand-primary)"
                      >
                        {{ item.adjustmentNo || ('#' + item.id) }}
                      </button>
                    </td>
                    <td class="text-xs text-slate-600 whitespace-nowrap">
                      {{ item.adjustmentDate ? (item.adjustmentDate | date: 'dd MMM yyyy') : '-' }}
                    </td>
                    <td class="text-xs text-slate-600 max-w-xs truncate">{{ item.note || '-' }}</td>
                    <td
                      class="text-right font-mono text-xs font-bold"
                      [class.text-emerald-700]="(item.total || 0) > 0"
                      [class.text-rose-600]="(item.total || 0) < 0"
                      [class.text-slate-700]="(item.total || 0) === 0"
                    >
                      Rp {{ (item.total || 0) | number: '1.0-0' }}
                    </td>
                    <td>
                      <div class="text-xs text-slate-700">{{ item.lastUpdateBy || '-' }}</div>
                      <div class="text-[11px] text-slate-400">
                        {{ item.lastUpdate ? (item.lastUpdate | date: 'dd MMM yyyy') : '-' }}
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="text-center py-10 text-slate-400">
                      Belum ada data Stock Adjustment pada periode ini.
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
export class AdjustmentListComponent implements OnInit {
  private readonly service = inject(AdjustmentService);
  private readonly router = inject(Router);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<Adjustment[]>([]);
  readonly loading = signal(false);

  readonly adjNo = signal('');
  readonly startDate = signal(DateApiUtil.toYmd());
  readonly endDate = signal(DateApiUtil.toYmd());
  readonly status = signal<string>('-1');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  ngOnInit(): void {
    this.restoreFilter();
    this.loadData();
  }

  loadData(): void {
    this.persistFilter();
    this.loading.set(true);
    this.service
      .filter(
        {
          adjustmentNumber: this.adjNo().trim(),
          startDate: DateApiUtil.toIsoWib(this.startDate()),
          endDate: DateApiUtil.toIsoWibEnd(this.endDate()),
          status: this.status(),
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
    const today = DateApiUtil.toYmd();
    this.adjNo.set('');
    this.startDate.set(today);
    this.endDate.set(today);
    this.status.set('-1');
    this.page.set(1);
    try {
      sessionStorage.removeItem(ADJ_FILTER_KEY);
    } catch {
      // ignore
    }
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

  createNew(): void {
    this.router.navigate(['/main/adjustment', 0]);
  }

  openDetail(item: Adjustment): void {
    this.router.navigate(['/main/adjustment', item.id]);
  }

  getRowActions(item: Adjustment): RowActionItem[] {
    const actions: RowActionItem[] = [
      {
        label: item.status === 10 || item.status === 0 ? 'Edit Adjustment' : 'Lihat Detail',
        action: () => this.openDetail(item),
      },
    ];
    if (item.status === 20) {
      actions.push({
        label: 'Print Adjustment (PDF)',
        action: () =>
          this.service.printPdf(item.id).subscribe({
            next: (blob) => FileDownloadUtil.openPdfBlob(blob),
          }),
      });
    }
    return actions;
  }

  private persistFilter(): void {
    try {
      sessionStorage.setItem(
        ADJ_FILTER_KEY,
        JSON.stringify({
          adjNo: this.adjNo(),
          startDate: this.startDate(),
          endDate: this.endDate(),
          status: this.status(),
          page: this.page(),
        })
      );
    } catch {
      // ignore
    }
  }

  private restoreFilter(): void {
    try {
      const raw = sessionStorage.getItem(ADJ_FILTER_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.adjNo !== undefined) this.adjNo.set(saved.adjNo);
      if (saved.startDate) this.startDate.set(saved.startDate);
      if (saved.endDate) this.endDate.set(saved.endDate);
      if (saved.status !== undefined) this.status.set(String(saved.status));
      if (saved.page) this.page.set(Number(saved.page));
    } catch {
      // ignore
    }
  }
}

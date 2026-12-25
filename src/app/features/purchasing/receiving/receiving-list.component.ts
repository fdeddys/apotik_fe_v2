import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  LucideDownload,
  LucidePlus,
  LucideRotateCcw,
  LucideSearch,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { FileDownloadUtil } from '../../../core/api/file-download.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { Receive } from './receiving.model';
import { ReceivingService } from './receiving.service';

const RECEIVE_FILTER_KEY = 'apotik_v2_receive_filter';

@Component({
  selector: 'app-receiving-list',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    AppActionMenuComponent,
    LucidePlus,
    LucideDownload,
    LucideSearch,
    LucideRotateCcw,
  ],
  templateUrl: './receiving-list.component.html',
})
export class ReceivingListComponent implements OnInit {
  private readonly service = inject(ReceivingService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<Receive[]>([]);
  readonly loading = signal(false);
  readonly exporting = signal(false);

  // Filters (properly separated RV No and PO No!)
  readonly receiveNo = signal('');
  readonly poNo = signal('');
  readonly supplierName = signal('');
  readonly startDate = signal(DateApiUtil.toYmd());
  readonly endDate = signal(DateApiUtil.toYmd());
  readonly status = signal<number>(-1);
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  ngOnInit(): void {
    this.restoreFilter();
    this.loadData();
  }

  private buildFilter() {
    return {
      receiveNumber: this.receiveNo().trim(),
      purchaseOrderNo: this.poNo().trim(),
      supplierName: this.supplierName().trim(),
      status: Number(this.status()),
      startDate: DateApiUtil.toIsoWib(this.startDate()),
      endDate: DateApiUtil.toIsoWibEnd(this.endDate()),
    };
  }

  loadData(): void {
    this.persistFilter();
    this.loading.set(true);
    this.service
      .filter(this.buildFilter(), this.page(), this.pageSize())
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
    this.receiveNo.set('');
    this.poNo.set('');
    this.supplierName.set('');
    this.startDate.set(today);
    this.endDate.set(today);
    this.status.set(-1);
    this.page.set(1);
    try {
      sessionStorage.removeItem(RECEIVE_FILTER_KEY);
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
    this.router.navigate(['/main/receive', 0]);
  }

  openDetail(rv: Receive): void {
    this.router.navigate(['/main/receive', rv.id]);
  }

  printPdf(rv: Receive): void {
    this.service.printPdf(rv.id).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  exportExcel(): void {
    if (this.exporting()) return;
    this.exporting.set(true);
    this.service
      .exportExcel(this.buildFilter())
      .pipe(finalize(() => this.exporting.set(false)))
      .subscribe({
        next: (blob) => {
          const filename = `Receiving_${this.startDate()}_${this.endDate()}.xlsx`;
          FileDownloadUtil.downloadExcelBlob(blob, filename);
          this.toast.success('Export Berhasil', `File ${filename} sedang diunduh.`);
        },
      });
  }

  getRowActions(rv: Receive): RowActionItem[] {
    const actions: RowActionItem[] = [
      {
        label: rv.status === 10 || rv.status === 0 ? 'Edit Receiving' : 'Lihat Detail',
        action: () => this.openDetail(rv),
      },
    ];
    if (rv.status === 20 || rv.status === 50) {
      actions.push({
        label: 'Print Receiving (PDF)',
        action: () => this.printPdf(rv),
      });
    }
    return actions;
  }

  private persistFilter(): void {
    try {
      sessionStorage.setItem(
        RECEIVE_FILTER_KEY,
        JSON.stringify({
          receiveNo: this.receiveNo(),
          poNo: this.poNo(),
          supplierName: this.supplierName(),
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
      const raw = sessionStorage.getItem(RECEIVE_FILTER_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.receiveNo !== undefined) this.receiveNo.set(saved.receiveNo);
      if (saved.poNo !== undefined) this.poNo.set(saved.poNo);
      if (saved.supplierName !== undefined) this.supplierName.set(saved.supplierName);
      if (saved.startDate) this.startDate.set(saved.startDate);
      if (saved.endDate) this.endDate.set(saved.endDate);
      if (saved.status !== undefined) this.status.set(Number(saved.status));
      if (saved.page) this.page.set(Number(saved.page));
    } catch {
      // ignore
    }
  }
}

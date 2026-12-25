import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { finalize } from 'rxjs';
import {
  LucideChevronDown,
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
import { PurchaseOrder } from './purchase-order.model';
import { PurchaseOrderService } from './purchase-order.service';

const PO_FILTER_KEY = 'apotik_v2_po_filter';

@Component({
  selector: 'app-purchase-order-list',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    OverlayModule,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    AppActionMenuComponent,
    LucidePlus,
    LucideChevronDown,
    LucideSearch,
    LucideRotateCcw,
  ],
  templateUrl: './purchase-order-list.component.html',
})
export class PurchaseOrderListComponent implements OnInit {
  private readonly poService = inject(PurchaseOrderService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly createMenuOpen = signal(false);
  readonly dropdownPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 6 },
  ];

  readonly items = signal<PurchaseOrder[]>([]);
  readonly loading = signal(false);

  // Filters
  readonly poNo = signal('');
  readonly supplierName = signal('');
  readonly startDate = signal(DateApiUtil.toYmd());
  readonly endDate = signal(DateApiUtil.toYmd());
  readonly status = signal<number>(-1);
  readonly typePo = signal<string>('');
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

    this.poService
      .filter(
        {
          purchaseOrderNumber: this.poNo().trim(),
          supplierName: this.supplierName().trim(),
          status: Number(this.status()),
          startDate: DateApiUtil.toIsoWib(this.startDate()),
          endDate: DateApiUtil.toIsoWibEnd(this.endDate()),
          typePo: this.typePo(),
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
    this.poNo.set('');
    this.supplierName.set('');
    this.startDate.set(today);
    this.endDate.set(today);
    this.status.set(-1);
    this.typePo.set('');
    this.page.set(1);
    try {
      sessionStorage.removeItem(PO_FILTER_KEY);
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

  createPo(typePo: '0' | '1' | '2'): void {
    this.createMenuOpen.set(false);
    this.router.navigate(['/main/purchase-order', typePo, 0]);
  }

  openDetail(po: PurchaseOrder): void {
    this.router.navigate(['/main/purchase-order', po.typePo || '0', po.id]);
  }

  printPo(po: PurchaseOrder): void {
    this.poService.printPdf(po.id).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
      error: () => this.toast.error('Gagal Cetak', 'Tidak dapat mengunduh PDF PO.'),
    });
  }

  getRowActions(po: PurchaseOrder): RowActionItem[] {
    const actions: RowActionItem[] = [
      {
        label: po.status === 10 || po.status === 0 ? 'Edit Purchase Order' : 'Lihat Detail PO',
        action: () => this.openDetail(po),
      },
    ];
    if (po.status === 20 || po.status === 40) {
      actions.push({
        label: 'Print Surat Pesanan (PDF)',
        action: () => this.printPo(po),
      });
    }
    return actions;
  }

  getTypePoLabel(typePo?: string): string {
    switch (typePo) {
      case '1':
        return 'PO Prekursor';
      case '2':
        return 'PO OOT';
      default:
        return 'PO Standar';
    }
  }

  getStatusLabel(status: number): string {
    switch (status) {
      case 0:
      case 1:
      case 10:
        return 'OUTSTANDING';
      case 20:
        return 'SUBMIT';
      case 30:
        return 'CANCEL';
      case 40:
        return 'RECEIVING';
      default:
        return `STATUS ${status}`;
    }
  }

  private persistFilter(): void {
    try {
      sessionStorage.setItem(
        PO_FILTER_KEY,
        JSON.stringify({
          poNo: this.poNo(),
          supplierName: this.supplierName(),
          startDate: this.startDate(),
          endDate: this.endDate(),
          status: this.status(),
          typePo: this.typePo(),
          page: this.page(),
        })
      );
    } catch {
      // ignore
    }
  }

  private restoreFilter(): void {
    try {
      const raw = sessionStorage.getItem(PO_FILTER_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.poNo !== undefined) this.poNo.set(saved.poNo);
      if (saved.supplierName !== undefined) this.supplierName.set(saved.supplierName);
      if (saved.startDate) this.startDate.set(saved.startDate);
      if (saved.endDate) this.endDate.set(saved.endDate);
      if (saved.status !== undefined) this.status.set(Number(saved.status));
      if (saved.typePo !== undefined) {
        this.typePo.set(saved.typePo === '-1' ? '' : String(saved.typePo));
      }
      if (saved.page) this.page.set(Number(saved.page));
    } catch {
      // ignore
    }
  }
}

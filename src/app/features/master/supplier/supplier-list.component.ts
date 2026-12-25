import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { LucidePlus, LucideRotateCcw, LucideSearch } from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { Lookup } from '../../admin/lookup/lookup.model';
import { LookupService } from '../../admin/lookup/lookup.service';
import { Supplier } from '../master-partner.models';
import { SupplierService } from './supplier.service';

@Component({
  selector: 'app-supplier-list',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    AppDialogComponent,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    AppActionMenuComponent,
    LucidePlus,
    LucideSearch,
    LucideRotateCcw,
  ],
  templateUrl: './supplier-list.component.html',
})
export class SupplierListComponent implements OnInit {
  private readonly service = inject(SupplierService);
  private readonly lookupService = inject(LookupService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<Supplier[]>([]);
  readonly banks = signal<Lookup[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly searchName = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);
  readonly dialogVisible = signal(false);
  readonly editing = signal<Supplier | null>(null);

  readonly form = this.fb.nonNullable.group({
    id: [0],
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required, Validators.maxLength(250)]],
    address: ['', [Validators.maxLength(250)]],
    city: ['', [Validators.maxLength(100)]],
    tax: [0, [Validators.min(0), Validators.max(100)]],
    picName: ['', [Validators.maxLength(100)]],
    picPhone: ['', [Validators.maxLength(50)]],
    bankId: [0],
    bankAccountNo: ['', [Validators.maxLength(100)]],
    bankAccountName: ['', [Validators.maxLength(150)]],
    status: [1],
  });

  ngOnInit(): void {
    this.loadBanks();
    this.loadData();
  }

  loadBanks(): void {
    this.lookupService.findByGroupName('bank').subscribe({
      next: (res) => this.banks.set(res?.contents ?? []),
    });
  }

  loadData(): void {
    this.loading.set(true);
    this.service
      .filter(this.searchName().trim(), this.page(), this.pageSize())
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
    this.editing.set(null);
    this.form.reset({
      id: 0,
      code: '',
      name: '',
      address: '',
      city: '',
      tax: 0,
      picName: '',
      picPhone: '',
      bankId: 0,
      bankAccountNo: '',
      bankAccountName: '',
      status: 1,
    });
    this.dialogVisible.set(true);
  }

  openEdit(item: Supplier): void {
    this.editing.set(item);
    this.form.reset({
      id: item.id,
      code: item.code ?? '',
      name: item.name ?? '',
      address: item.address ?? '',
      city: item.city ?? '',
      tax: item.tax ?? 0,
      picName: item.picName ?? '',
      picPhone: item.picPhone ?? '',
      bankId: item.bankId ?? 0,
      bankAccountNo: item.bankAccountNo ?? '',
      bankAccountName: item.bankAccountName ?? '',
      status: item.status ?? 1,
    });
    this.dialogVisible.set(true);
  }

  getRowActions(item: Supplier): RowActionItem[] {
    return [{ label: 'Edit Supplier', action: () => this.openEdit(item) }];
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.saving.set(true);

    this.service
      .save({
        id: raw.id,
        code: raw.code,
        name: raw.name.trim(),
        address: raw.address.trim(),
        city: raw.city.trim(),
        tax: Number(raw.tax) || 0,
        picName: raw.picName.trim(),
        picPhone: raw.picPhone.trim(),
        bankId: Number(raw.bankId) || 0,
        bank: null,
        bankAccountNo: raw.bankAccountNo.trim(),
        bankAccountName: raw.bankAccountName.trim(),
        status: Number(raw.status),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Berhasil', 'Data supplier tersimpan.');
            this.dialogVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan supplier.');
          }
        },
      });
  }
}

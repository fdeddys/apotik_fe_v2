import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  LucidePlus,
  LucideRotateCcw,
  LucideSearch,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { Lookup, LookupGroup } from './lookup.model';
import { LookupService } from './lookup.service';

@Component({
  selector: 'app-lookup-list',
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
  templateUrl: './lookup-list.component.html',
})
export class LookupListComponent implements OnInit {
  private readonly lookupService = inject(LookupService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];

  readonly items = signal<Lookup[]>([]);
  readonly groups = signal<LookupGroup[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);

  readonly searchName = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  readonly dialogVisible = signal(false);
  readonly editingItem = signal<Lookup | null>(null);

  readonly form = this.fb.nonNullable.group({
    id: [0],
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required, Validators.maxLength(250)]],
    lookupGroupId: [0, [Validators.required, Validators.min(1)]],
    status: [1, [Validators.required]],
  });

  ngOnInit(): void {
    this.loadGroups();
    this.loadData();
  }

  loadGroups(): void {
    this.lookupService.getAllGroups().subscribe({
      next: (res) => {
        this.groups.set(res?.contents ?? []);
      },
    });
  }

  loadData(): void {
    this.loading.set(true);
    this.lookupService
      .filter({ name: this.searchName().trim() }, this.page(), this.pageSize())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.items.set(res?.contents ?? []);
          this.totalItems.set(res?.totalRow ?? 0);
        },
        error: () => {
          this.items.set([]);
        },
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

  onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    this.loadData();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(Number(size));
    this.page.set(1);
    this.loadData();
  }

  openCreate(): void {
    this.editingItem.set(null);
    const defaultGroupId = this.groups()[0]?.id ?? 0;
    this.form.reset({
      id: 0,
      code: '',
      name: '',
      lookupGroupId: defaultGroupId,
      status: 1,
    });
    this.dialogVisible.set(true);
  }

  openEdit(item: Lookup): void {
    // Clone values into form so cancelling never mutates table row
    this.editingItem.set(item);
    this.form.reset({
      id: item.id,
      code: item.code ?? '',
      name: item.name ?? '',
      lookupGroupId: item.lookupGroupId,
      status: item.status ?? 1,
    });
    this.dialogVisible.set(true);
  }

  getRowActions(item: Lookup): RowActionItem[] {
    return [
      {
        label: 'Edit Lookup',
        action: () => this.openEdit(item),
      },
    ];
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.saving.set(true);

    this.lookupService
      .save({
        id: raw.id,
        code: raw.code,
        name: raw.name.trim(),
        lookupGroupId: Number(raw.lookupGroupId),
        lookupGroup: null,
        status: Number(raw.status),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success(
              'Berhasil Disimpan',
              raw.id === 0 ? 'Lookup baru berhasil ditambahkan.' : 'Data lookup diperbarui.'
            );
            this.dialogVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal Menyimpan', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }
}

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
import { Brand } from '../master-basic.models';
import { BrandService } from './brand.service';

@Component({
  selector: 'app-brand-list',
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
  template: `
    <div class="space-y-6">
      <section class="app-card p-6">
        <h2 class="text-base font-bold text-slate-800 mb-4">Filter Brand</h2>
        <form (ngSubmit)="onSearch()" class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Kode Brand</label>
            <input type="text" name="searchCode" [ngModel]="searchCode()" (ngModelChange)="searchCode.set($event)" placeholder="Kode..." class="app-input" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Nama Brand</label>
            <input type="text" name="searchName" [ngModel]="searchName()" (ngModelChange)="searchName.set($event)" placeholder="Nama brand..." class="app-input" />
          </div>
          <div class="flex items-center gap-2.5">
            <button type="submit" class="btn-brand-gradient inline-flex items-center gap-2 text-xs">
              <svg lucideSearch [size]="15"></svg>
              <span>Cari</span>
            </button>
            <button type="button" (click)="onReset()" class="btn-secondary-outline">
              <svg lucideRotateCcw [size]="14"></svg>
              <span>Reset</span>
            </button>
          </div>
        </form>
      </section>

      <section class="app-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 class="text-base font-bold text-slate-800">Master Brand</h2>
            <p class="text-xs text-slate-400 mt-0.5">Daftar merek / prinsipal obat</p>
          </div>
          <button type="button" (click)="openCreate()" class="btn-brand-gradient inline-flex items-center gap-2 text-xs self-start sm:self-auto">
            <svg lucidePlus [size]="16"></svg>
            <span>Tambah Brand</span>
          </button>
        </div>

        <div class="flex items-center gap-2 text-xs text-slate-600 mb-4">
          <span>Show</span>
          <select class="app-select !w-20 !h-9" [ngModel]="pageSize()" (ngModelChange)="onPageSizeChange($event)">
            @for (size of pageSizeOptions; track size) {
              <option [value]="size">{{ size }}</option>
            }
          </select>
          <span>entries</span>
        </div>

        <div class="overflow-x-auto rounded-xl border border-slate-200/70">
          <table class="app-table min-w-[38rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-28">Action</th>
                <th class="w-28">Status</th>
                <th class="w-36">Kode</th>
                <th>Nama Brand</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (row of [1, 2, 3, 4]; track row) {
                  <tr><td colspan="5"><div class="h-6 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
                }
              } @else {
                @for (item of items(); track item.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500 font-medium">{{ (page() - 1) * pageSize() + i + 1 }}</td>
                    <td><app-action-menu [items]="getRowActions(item)" /></td>
                    <td><app-status-badge [status]="item.status" mode="active" /></td>
                    <td><span class="font-mono text-xs font-bold" style="color: var(--brand-primary)">{{ item.code || '-' }}</span></td>
                    <td class="font-semibold text-slate-800">{{ item.name }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="text-center py-10 text-slate-400">Belum ada data brand.</td></tr>
                }
              }
            </tbody>
          </table>
        </div>

        <app-pagination [page]="page()" [pageSize]="pageSize()" [totalItems]="totalItems()" (pageChange)="onPageChange($event)" />
      </section>
    </div>

    <app-dialog
      [visible]="dialogVisible()"
      (visibleChange)="dialogVisible.set($event)"
      [title]="editing() ? 'Edit Brand' : 'Tambah Brand Baru'"
      maxWidth="28rem"
    >
      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4">
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Kode</label>
          <input type="text" formControlName="code" placeholder="(Auto Generate)" class="app-input" />
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Nama Brand <span class="text-rose-500">*</span></label>
          <input type="text" formControlName="name" placeholder="Masukkan nama brand" class="app-input" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <span class="text-[11px] text-rose-600">Nama brand wajib diisi.</span>
          }
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Status</label>
          <select formControlName="status" class="app-select">
            <option [value]="1">Active</option>
            <option [value]="0">Inactive</option>
          </select>
        </div>
      </form>
      <div dialogFooter class="flex justify-end gap-2">
        <button type="button" (click)="dialogVisible.set(false)" [disabled]="saving()" class="btn-secondary-outline">Batal</button>
        <button type="button" (click)="save()" [disabled]="form.invalid || saving()" class="btn-brand-gradient text-xs disabled:opacity-50">
          {{ saving() ? 'Menyimpan...' : 'Simpan' }}
        </button>
      </div>
    </app-dialog>
  `,
})
export class BrandListComponent implements OnInit {
  private readonly service = inject(BrandService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<Brand[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly searchCode = signal('');
  readonly searchName = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);
  readonly dialogVisible = signal(false);
  readonly editing = signal<Brand | null>(null);

  readonly form = this.fb.nonNullable.group({
    id: [0],
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required, Validators.maxLength(250)]],
    status: [1],
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.service
      .filter(this.searchCode().trim(), this.searchName().trim(), this.page(), this.pageSize())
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
    this.editing.set(null);
    this.form.reset({ id: 0, code: '', name: '', status: 1 });
    this.dialogVisible.set(true);
  }

  openEdit(item: Brand): void {
    this.editing.set(item);
    this.form.reset({ id: item.id, code: item.code ?? '', name: item.name, status: item.status });
    this.dialogVisible.set(true);
  }

  getRowActions(item: Brand): RowActionItem[] {
    return [{ label: 'Edit Brand', action: () => this.openEdit(item) }];
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.saving.set(true);
    this.service
      .save({ id: raw.id, code: raw.code, name: raw.name.trim(), status: Number(raw.status) })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Berhasil', 'Data brand tersimpan.');
            this.dialogVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan data.');
          }
        },
      });
  }
}

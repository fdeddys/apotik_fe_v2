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
import { Warehouse } from '../master-basic.models';
import { WarehouseService } from './warehouse.service';

@Component({
  selector: 'app-warehouse-list',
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
        <h2 class="text-base font-bold text-slate-800 mb-4">Filter Gudang (Warehouse)</h2>
        <form (ngSubmit)="onSearch()" class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div class="flex flex-col gap-1.5 md:col-span-2">
            <label class="text-xs font-semibold text-slate-700">Nama Gudang</label>
            <div class="relative">
              <svg lucideSearch [size]="16" class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"></svg>
              <input
                type="text"
                name="searchName"
                [ngModel]="searchName()"
                (ngModelChange)="searchName.set($event)"
                placeholder="Cari nama gudang..."
                class="app-input !pl-10"
              />
            </div>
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
            <h2 class="text-base font-bold text-slate-800">Master Gudang (Warehouse)</h2>
            <p class="text-xs text-slate-400 mt-0.5">Lokasi penyimpanan stok dengan hak akses barang masuk (IN) & keluar (OUT)</p>
          </div>
          <button type="button" (click)="openCreate()" class="btn-brand-gradient inline-flex items-center gap-2 text-xs self-start sm:self-auto">
            <svg lucidePlus [size]="16"></svg>
            <span>Tambah Gudang</span>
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
          <table class="app-table min-w-[44rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-28">Action</th>
                <th class="w-28">Status</th>
                <th class="w-36">Kode</th>
                <th>Nama Gudang</th>
                <th class="w-24 !text-center">Gudang IN</th>
                <th class="w-24 !text-center">Gudang OUT</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (row of [1, 2, 3, 4]; track row) {
                  <tr><td colspan="7"><div class="h-6 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
                }
              } @else {
                @for (item of items(); track item.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500 font-medium">{{ (page() - 1) * pageSize() + i + 1 }}</td>
                    <td><app-action-menu [items]="getRowActions(item)" /></td>
                    <td><app-status-badge [status]="item.status" mode="active" /></td>
                    <td><span class="font-mono text-xs font-bold" style="color: var(--brand-primary)">{{ item.code || '-' }}</span></td>
                    <td class="font-semibold text-slate-800">{{ item.name }}</td>
                    <td class="text-center">
                      <span
                        class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold"
                        [class.bg-emerald-50]="item.whIn === 1"
                        [class.text-emerald-700]="item.whIn === 1"
                        [class.bg-slate-100]="item.whIn !== 1"
                        [class.text-slate-500]="item.whIn !== 1"
                      >
                        {{ item.whIn === 1 ? 'Y' : 'N' }}
                      </span>
                    </td>
                    <td class="text-center">
                      <span
                        class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold"
                        [class.bg-sky-50]="item.whOut === 1"
                        [class.text-sky-700]="item.whOut === 1"
                        [class.bg-slate-100]="item.whOut !== 1"
                        [class.text-slate-500]="item.whOut !== 1"
                      >
                        {{ item.whOut === 1 ? 'Y' : 'N' }}
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="text-center py-10 text-slate-400">Belum ada data gudang.</td></tr>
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
      [title]="editing() ? 'Edit Gudang' : 'Tambah Gudang Baru'"
      maxWidth="30rem"
    >
      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4">
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Kode</label>
          <input type="text" formControlName="code" placeholder="(Auto Generate)" class="app-input" />
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Nama Gudang <span class="text-rose-500">*</span></label>
          <input type="text" formControlName="name" placeholder="Contoh: Gudang Utama, Etalase" class="app-input" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <span class="text-[11px] text-rose-600">Nama gudang wajib diisi.</span>
          }
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Warehouse IN (Terima)</label>
            <select formControlName="whIn" class="app-select">
              <option [value]="1">Ya (Y)</option>
              <option [value]="0">Tidak (N)</option>
            </select>
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Warehouse OUT (Jual)</label>
            <select formControlName="whOut" class="app-select">
              <option [value]="1">Ya (Y)</option>
              <option [value]="0">Tidak (N)</option>
            </select>
          </div>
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
export class WarehouseListComponent implements OnInit {
  private readonly service = inject(WarehouseService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<Warehouse[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly searchName = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);
  readonly dialogVisible = signal(false);
  readonly editing = signal<Warehouse | null>(null);

  readonly form = this.fb.nonNullable.group({
    id: [0],
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    whIn: [1],
    whOut: [1],
    status: [1],
  });

  ngOnInit(): void {
    this.loadData();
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
    this.form.reset({ id: 0, code: '', name: '', whIn: 1, whOut: 1, status: 1 });
    this.dialogVisible.set(true);
  }

  openEdit(item: Warehouse): void {
    this.editing.set(item);
    this.form.reset({
      id: item.id,
      code: item.code ?? '',
      name: item.name,
      whIn: item.whIn ?? 1,
      whOut: item.whOut ?? 1,
      status: item.status ?? 1,
    });
    this.dialogVisible.set(true);
  }

  getRowActions(item: Warehouse): RowActionItem[] {
    return [{ label: 'Edit Gudang', action: () => this.openEdit(item) }];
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
        whIn: Number(raw.whIn),
        whOut: Number(raw.whOut),
        status: Number(raw.status),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Berhasil', 'Data gudang tersimpan.');
            this.dialogVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan data.');
          }
        },
      });
  }
}

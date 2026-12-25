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
import { Customer } from '../master-partner.models';
import { CustomerService } from './customer.service';

@Component({
  selector: 'app-customer-list',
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
        <h2 class="text-base font-bold text-slate-800 mb-4">Filter Customer (B2B / Kredit)</h2>
        <form (ngSubmit)="onSearch()" class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div class="flex flex-col gap-1.5 md:col-span-2">
            <label class="text-xs font-semibold text-slate-700">Nama Customer</label>
            <div class="relative">
              <svg lucideSearch [size]="16" class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"></svg>
              <input
                type="text"
                name="searchName"
                [ngModel]="searchName()"
                (ngModelChange)="searchName.set($event)"
                placeholder="Cari nama customer kredit / instansi..."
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
            <h2 class="text-base font-bold text-slate-800">Master Customer (B2B / Kredit)</h2>
            <p class="text-xs text-slate-400 mt-0.5">Rekanan pembelian kredit dengan Term of Payment (TOP)</p>
          </div>
          <button type="button" (click)="openCreate()" class="btn-brand-gradient inline-flex items-center gap-2 text-xs self-start sm:self-auto">
            <svg lucidePlus [size]="16"></svg>
            <span>Tambah Customer</span>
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
          <table class="app-table min-w-[48rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-28">Action</th>
                <th class="w-28">Status</th>
                <th class="w-32">Kode</th>
                <th>Nama & Alamat</th>
                <th>Kontak</th>
                <th class="w-24 !text-center">TOP</th>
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
                    <td>
                      <div class="font-semibold text-slate-800">{{ item.name }}</div>
                      @if (item.address1) {
                        <div class="text-[11px] text-slate-400 truncate max-w-xs">{{ item.address1 }}</div>
                      }
                    </td>
                    <td>
                      <div class="text-xs font-medium text-slate-700">{{ item.contactPerson || '-' }}</div>
                      @if (item.phoneNumber) {
                        <div class="text-[11px] text-slate-400">{{ item.phoneNumber }}</div>
                      }
                    </td>
                    <td class="text-center text-xs font-semibold text-slate-700">{{ item.top ?? 0 }} hr</td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="text-center py-10 text-slate-400">Belum ada data customer.</td></tr>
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
      [title]="editing() ? 'Edit Customer — ' + editing()!.name : 'Tambah Customer Baru'"
      maxWidth="40rem"
    >
      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Kode</label>
            <input type="text" formControlName="code" placeholder="(Auto Generate)" class="app-input" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Term of Payment (Hari)</label>
            <input type="number" formControlName="top" min="0" class="app-input" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Status</label>
            <select formControlName="status" class="app-select">
              <option [value]="1">Active</option>
              <option [value]="0">Inactive</option>
            </select>
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Nama Customer <span class="text-rose-500">*</span></label>
          <input type="text" formControlName="name" placeholder="Nama klinik / perusahaan / customer" class="app-input" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <span class="text-[11px] text-rose-600">Nama customer wajib diisi.</span>
          }
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Alamat Baris 1</label>
            <input type="text" formControlName="address1" placeholder="Jalan / Nomor" class="app-input" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Alamat Baris 2</label>
            <input type="text" formControlName="address2" placeholder="Kelurahan / Kecamatan" class="app-input" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Alamat Baris 3</label>
            <input type="text" formControlName="address3" placeholder="Kota / Kabupaten" class="app-input" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Alamat Baris 4</label>
            <input type="text" formControlName="address4" placeholder="Provinsi / Kode Pos" class="app-input" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Contact Person</label>
            <input type="text" formControlName="contactPerson" placeholder="Nama PIC" class="app-input" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">No. Telepon</label>
            <input type="text" formControlName="phoneNumber" placeholder="No. telepon / HP" class="app-input" />
          </div>
        </div>
      </form>
      <div dialogFooter class="flex justify-end gap-2">
        <button type="button" (click)="dialogVisible.set(false)" [disabled]="saving()" class="btn-secondary-outline">Batal</button>
        <button type="button" (click)="save()" [disabled]="form.invalid || saving()" class="btn-brand-gradient text-xs disabled:opacity-50">
          {{ saving() ? 'Menyimpan...' : 'Simpan Customer' }}
        </button>
      </div>
    </app-dialog>
  `,
})
export class CustomerListComponent implements OnInit {
  private readonly service = inject(CustomerService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<Customer[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly searchName = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);
  readonly dialogVisible = signal(false);
  readonly editing = signal<Customer | null>(null);

  readonly form = this.fb.nonNullable.group({
    id: [0],
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required, Validators.maxLength(250)]],
    top: [0, [Validators.min(0)]],
    address1: ['', [Validators.maxLength(250)]],
    address2: ['', [Validators.maxLength(250)]],
    address3: ['', [Validators.maxLength(250)]],
    address4: ['', [Validators.maxLength(250)]],
    contactPerson: ['', [Validators.maxLength(150)]],
    phoneNumber: ['', [Validators.maxLength(50)]],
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
    this.form.reset({
      id: 0,
      code: '',
      name: '',
      top: 0,
      address1: '',
      address2: '',
      address3: '',
      address4: '',
      contactPerson: '',
      phoneNumber: '',
      status: 1,
    });
    this.dialogVisible.set(true);
  }

  openEdit(item: Customer): void {
    this.editing.set(item);
    this.form.reset({
      id: item.id,
      code: item.code ?? '',
      name: item.name ?? '',
      top: item.top ?? 0,
      address1: item.address1 ?? '',
      address2: item.address2 ?? '',
      address3: item.address3 ?? '',
      address4: item.address4 ?? '',
      contactPerson: item.contactPerson ?? '',
      phoneNumber: item.phoneNumber ?? '',
      status: item.status ?? 1,
    });
    this.dialogVisible.set(true);
  }

  getRowActions(item: Customer): RowActionItem[] {
    return [{ label: 'Edit Customer', action: () => this.openEdit(item) }];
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
        top: Number(raw.top) || 0,
        address1: raw.address1.trim(),
        address2: raw.address2.trim(),
        address3: raw.address3.trim(),
        address4: raw.address4.trim(),
        contactPerson: raw.contactPerson.trim(),
        phoneNumber: raw.phoneNumber.trim(),
        status: Number(raw.status),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Berhasil', 'Data customer tersimpan.');
            this.dialogVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan customer.');
          }
        },
      });
  }
}

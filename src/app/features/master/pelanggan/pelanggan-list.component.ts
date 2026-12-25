import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { LucidePlus, LucideRotateCcw, LucideSearch } from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { Pelanggan } from '../master-partner.models';
import { PelangganService } from './pelanggan.service';

@Component({
  selector: 'app-pelanggan-list',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    ReactiveFormsModule,
    AppDialogComponent,
    AppPaginationComponent,
    AppActionMenuComponent,
    LucidePlus,
    LucideSearch,
    LucideRotateCcw,
  ],
  template: `
    <div class="space-y-6">
      <section class="app-card p-6">
        <h2 class="text-base font-bold text-slate-800 mb-4">Filter Pelanggan / Praktisi Kesehatan</h2>
        <form (ngSubmit)="onSearch()" class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div class="flex flex-col gap-1.5 md:col-span-2">
            <label class="text-xs font-semibold text-slate-700">Nama Pelanggan</label>
            <div class="relative">
              <svg lucideSearch [size]="16" class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"></svg>
              <input
                type="text"
                name="searchName"
                [ngModel]="searchName()"
                (ngModelChange)="searchName.set($event)"
                placeholder="Cari nama pelanggan / dokter / bidan..."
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
            <h2 class="text-base font-bold text-slate-800">Master Pelanggan</h2>
            <p class="text-xs text-slate-400 mt-0.5">Registri pembeli / tenaga kesehatan beserta No. STR & profesi</p>
          </div>
          <button type="button" (click)="openCreate()" class="btn-brand-gradient inline-flex items-center gap-2 text-xs self-start sm:self-auto">
            <svg lucidePlus [size]="16"></svg>
            <span>Tambah Pelanggan</span>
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
          <table class="app-table min-w-[54rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-28">Action</th>
                <th class="w-32">Tgl Masuk</th>
                <th>Nama</th>
                <th>Instansi</th>
                <th>No. STR</th>
                <th>Profesi</th>
                <th>No. HP</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                @for (row of [1, 2, 3, 4, 5]; track row) {
                  <tr><td colspan="8"><div class="h-6 rounded-lg bg-slate-100 animate-pulse"></div></td></tr>
                }
              } @else {
                @for (item of items(); track item.id; let i = $index) {
                  <tr>
                    <td class="text-center text-slate-500 font-medium">{{ (page() - 1) * pageSize() + i + 1 }}</td>
                    <td><app-action-menu [items]="getRowActions(item)" /></td>
                    <td class="text-xs text-slate-600 whitespace-nowrap">
                      {{ item.tglMasuk ? (item.tglMasuk | date: 'dd MMM yyyy') : '-' }}
                    </td>
                    <td class="font-semibold text-slate-800">{{ item.nama }}</td>
                    <td class="text-slate-600">{{ item.instansi || '-' }}</td>
                    <td>
                      @if (item.noStr) {
                        <span class="font-mono text-xs font-semibold" style="color: var(--brand-primary)">{{ item.noStr }}</span>
                      } @else {
                        <span class="text-slate-400">-</span>
                      }
                    </td>
                    <td>
                      @if (item.profesi) {
                        <span class="inline-flex px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                          {{ item.profesi }}
                        </span>
                      } @else {
                        <span class="text-slate-400">-</span>
                      }
                    </td>
                    <td class="text-slate-600 font-mono text-xs">{{ item.noHp || '-' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="8" class="text-center py-10 text-slate-400">Belum ada data pelanggan.</td></tr>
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
      [title]="editing() ? 'Edit Pelanggan — ' + editing()!.nama : 'Tambah Pelanggan Baru'"
      maxWidth="36rem"
    >
      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Tanggal Masuk</label>
            <input type="date" formControlName="tglMasuk" class="app-input" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">No. HP</label>
            <input type="text" formControlName="noHp" placeholder="08xxxxxxxxxx" class="app-input" />
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Nama Pelanggan <span class="text-rose-500">*</span></label>
          <input type="text" formControlName="nama" placeholder="Nama lengkap" class="app-input" />
          @if (form.controls.nama.touched && form.controls.nama.invalid) {
            <span class="text-[11px] text-rose-600">Nama pelanggan wajib diisi.</span>
          }
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Instansi / Klinik / RS</label>
          <input type="text" formControlName="instansi" placeholder="Nama instansi" class="app-input" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">No. STR</label>
            <input type="text" formControlName="noStr" placeholder="Nomor STR praktisi" class="app-input" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-700">Profesi</label>
            <input type="text" formControlName="profesi" placeholder="Dokter / Bidan / Perawat" class="app-input" />
          </div>
        </div>
      </form>
      <div dialogFooter class="flex justify-end gap-2">
        <button type="button" (click)="dialogVisible.set(false)" [disabled]="saving()" class="btn-secondary-outline">Batal</button>
        <button type="button" (click)="save()" [disabled]="form.invalid || saving()" class="btn-brand-gradient text-xs disabled:opacity-50">
          {{ saving() ? 'Menyimpan...' : 'Simpan Pelanggan' }}
        </button>
      </div>
    </app-dialog>
  `,
})
export class PelangganListComponent implements OnInit {
  private readonly service = inject(PelangganService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];
  readonly items = signal<Pelanggan[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly searchName = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);
  readonly dialogVisible = signal(false);
  readonly editing = signal<Pelanggan | null>(null);

  readonly form = this.fb.nonNullable.group({
    id: [0],
    tglMasuk: [''],
    nama: ['', [Validators.required, Validators.maxLength(250)]],
    instansi: ['', [Validators.maxLength(250)]],
    noStr: ['', [Validators.maxLength(250)]],
    profesi: ['', [Validators.maxLength(250)]],
    noHp: ['', [Validators.maxLength(50)]],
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
      tglMasuk: DateApiUtil.toYmd(),
      nama: '',
      instansi: '',
      noStr: '',
      profesi: '',
      noHp: '',
    });
    this.dialogVisible.set(true);
  }

  openEdit(item: Pelanggan): void {
    this.editing.set(item);
    this.form.reset({
      id: item.id,
      tglMasuk: DateApiUtil.parseToYmd(item.tglMasuk),
      nama: item.nama ?? '',
      instansi: item.instansi ?? '',
      noStr: item.noStr ?? '',
      profesi: item.profesi ?? '',
      noHp: item.noHp ?? '',
    });
    this.dialogVisible.set(true);
  }

  getRowActions(item: Pelanggan): RowActionItem[] {
    return [
      { label: 'Edit Pelanggan', action: () => this.openEdit(item) },
      {
        label: 'Hapus Pelanggan',
        danger: true,
        dividerBefore: true,
        action: () => this.confirmDelete(item),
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
    this.service
      .save({
        id: raw.id,
        tglMasuk: DateApiUtil.toUtcIso(raw.tglMasuk),
        nama: raw.nama.trim(),
        instansi: raw.instansi.trim(),
        noStr: raw.noStr.trim(),
        profesi: raw.profesi.trim(),
        noHp: raw.noHp.trim(),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Berhasil', 'Data pelanggan tersimpan.');
            this.dialogVisible.set(false);
            this.loadData();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan pelanggan.');
          }
        },
      });
  }

  async confirmDelete(item: Pelanggan): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Pelanggan',
      message: `Apakah Anda yakin ingin menghapus pelanggan "${item.nama}"? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.delete(item.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Terhapus', `Pelanggan "${item.nama}" berhasil dihapus.`);
          this.loadData();
        } else {
          this.toast.error('Gagal Menghapus', res?.errDesc || 'Terjadi kesalahan.');
        }
      },
    });
  }
}

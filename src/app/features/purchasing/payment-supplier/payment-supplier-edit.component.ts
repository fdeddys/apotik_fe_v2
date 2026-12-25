import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  LucideArrowLeft,
  LucideBuilding2,
  LucideCheckCircle2,
  LucidePlus,
  LucidePrinter,
  LucideSave,
  LucideSearch,
  LucideTrash2,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { DateApiUtil } from '../../../core/api/date-api.util';
import { FileDownloadUtil } from '../../../core/api/file-download.util';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import { Lookup } from '../../admin/lookup/lookup.model';
import { LookupService } from '../../admin/lookup/lookup.service';
import { Supplier } from '../../master/master-partner.models';
import { SupplierService } from '../../master/supplier/supplier.service';
import { Receive } from '../receiving/receiving.model';
import { ReceivingService } from '../receiving/receiving.service';
import {
  PaymentSupplier,
  PaymentSupplierDetail,
  PaymentSupplierService,
} from './payment-supplier.service';

@Component({
  selector: 'app-payment-supplier-edit',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    AppDialogComponent,
    AppPaginationComponent,
    AppStatusBadgeComponent,
    LucideArrowLeft,
    LucideSave,
    LucideCheckCircle2,
    LucidePlus,
    LucidePrinter,
    LucideTrash2,
    LucideSearch,
    LucideBuilding2,
  ],
  template: `
    <div class="space-y-6">
      <section class="app-card p-6">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div class="flex items-center gap-3">
            <button type="button" (click)="backToList()" class="btn-secondary-outline !px-3">
              <svg lucideArrowLeft [size]="15"></svg>
              <span>Kembali</span>
            </button>
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-base font-bold text-slate-800 m-0">
                  {{ paymentId() ? paymentNo() : 'Pembayaran Supplier Baru' }}
                </h2>
                <app-status-badge [status]="status()" />
              </div>
              <p class="text-xs text-slate-400 mt-0.5">Alokasi faktur / dokumen Receiving untuk pelunasan ke PBF</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            @if (isEditable()) {
              <button type="button" (click)="saveHeader()" [disabled]="busy()" class="btn-secondary-outline">
                <svg lucideSave [size]="15"></svg>
                <span>Simpan Draft</span>
              </button>
            }
            @if (status() === 10 || status() === 1) {
              <button
                type="button"
                (click)="approvePayment()"
                [disabled]="busy() || detailTotal() === 0"
                class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
              >
                <svg lucideCheckCircle2 [size]="15"></svg>
                <span>Approve Pembayaran</span>
              </button>
            }
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5">
          <div class="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Tanggal Pembayaran</label>
              <input type="date" [ngModel]="paymentDate()" (ngModelChange)="paymentDate.set($event)" [disabled]="!isEditable()" class="app-input" />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Metode Pembayaran</label>
              <select class="app-select" [ngModel]="paymentTypeId()" (ngModelChange)="paymentTypeId.set(+$event)" [disabled]="!isEditable()">
                @for (pt of paymentTypes(); track pt.id) {
                  <option [ngValue]="pt.id">{{ pt.name }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">Supplier / PBF <span class="text-rose-500">*</span></label>
              <select class="app-select" [ngModel]="supplierId()" (ngModelChange)="onSupplierChange(+$event)" [disabled]="!isEditable() || detailTotal() > 0">
                <option [ngValue]="0">-- Pilih Supplier --</option>
                @for (s of suppliers(); track s.id) {
                  <option [ngValue]="s.id">{{ s.name }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-slate-700">No. Referensi / Bukti Transfer</label>
              <input type="text" [ngModel]="paymentReff()" (ngModelChange)="paymentReff.set($event)" [disabled]="!isEditable()" placeholder="No. transfer / giro / kwitansi..." class="app-input" />
            </div>

            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label class="text-xs font-semibold text-slate-700">Catatan (Note)</label>
              <textarea
                rows="2"
                [ngModel]="note()"
                (ngModelChange)="note.set($event)"
                [disabled]="!isEditable()"
                placeholder="Catatan pembayaran..."
                class="w-full rounded-xl border border-[#dce3ec] p-3 text-xs text-slate-800 outline-none focus:border-[var(--brand-primary)] disabled:bg-slate-50"
              ></textarea>
            </div>
          </div>

          <!-- Bank Info & Total Card -->
          <div class="lg:col-span-4 space-y-4">
            <div class="rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
              <div class="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2">
                <svg lucideBuilding2 [size]="15" style="color: var(--brand-primary)"></svg>
                <span>Info Rekening Supplier</span>
              </div>
              @if (supplierDetail(); as supp) {
                <div class="space-y-1 text-xs text-slate-600">
                  <div>Bank: <b class="text-slate-800">{{ supp.bank?.name || '-' }}</b></div>
                  <div>No. Rek: <b class="font-mono text-slate-800">{{ supp.bankAccountNo || '-' }}</b></div>
                  <div>A/N: <b class="text-slate-800">{{ supp.bankAccountName || '-' }}</b></div>
                </div>
              } @else {
                <div class="text-xs text-slate-400">Pilih supplier untuk melihat rekening bank.</div>
              }
            </div>

            <div class="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 flex items-center justify-between">
              <span class="text-xs font-bold uppercase tracking-wide text-slate-500">Total Bayar</span>
              <span class="text-xl font-extrabold" style="color: var(--brand-primary)">
                Rp {{ total() | number: '1.0-0' }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- Allocated Receivings Table Card -->
      <section class="app-card p-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 class="text-sm font-bold text-slate-800 m-0">Daftar Receiving yang Dibayarkan</h3>
            <p class="text-xs text-slate-400 mt-0.5">Tambahkan satu atau beberapa dokumen Receiving berstatus Approved</p>
          </div>
          @if (isEditable()) {
            <button
              type="button"
              (click)="openReceivePicker()"
              [disabled]="!supplierId() || busy()"
              class="btn-brand-gradient inline-flex items-center gap-1.5 text-xs disabled:opacity-40"
            >
              <svg lucidePlus [size]="15"></svg>
              <span>Tambah Receiving</span>
            </button>
          }
        </div>

        <div class="overflow-x-auto rounded-xl border border-slate-200/70">
          <table class="app-table min-w-[46rem]">
            <thead>
              <tr>
                <th class="w-12 !text-center">No</th>
                <th class="w-24 !text-center">Aksi</th>
                <th>No. Receiving</th>
                <th class="w-32">Tgl Receiving</th>
                <th>Supplier</th>
                <th class="w-36 !text-right">Nominal</th>
              </tr>
            </thead>
            <tbody>
              @for (d of details(); track d.id; let i = $index) {
                <tr>
                  <td class="text-center text-slate-500 font-medium">{{ (detailPage() - 1) * detailPageSize + i + 1 }}</td>
                  <td class="text-center">
                    <div class="inline-flex items-center gap-1">
                      <button
                        type="button"
                        (click)="printReceiving(d.receiveId)"
                        class="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 cursor-pointer"
                        title="Print Receiving PDF"
                      >
                        <svg lucidePrinter [size]="14"></svg>
                      </button>
                      @if (status() === 10 || status() === 1) {
                        <button
                          type="button"
                          (click)="deleteDetail(d)"
                          class="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Hapus alokasi"
                        >
                          <svg lucideTrash2 [size]="14"></svg>
                        </button>
                      }
                    </div>
                  </td>
                  <td class="font-mono text-xs font-bold" style="color: var(--brand-primary)">
                    {{ d.receive?.receiveNo || ('#' + d.receiveId) }}
                  </td>
                  <td class="text-xs text-slate-600">
                    {{ d.receive?.receiveDate ? (d.receive!.receiveDate | date: 'dd MMM yyyy') : '-' }}
                  </td>
                  <td class="font-semibold text-slate-800">{{ d.receive?.supplier?.name || supplierDetail()?.name || '-' }}</td>
                  <td class="text-right font-bold text-slate-800">Rp {{ (d.total || 0) | number: '1.0-0' }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="text-center py-10 text-slate-400">
                    Belum ada dokumen Receiving yang dialokasikan. Klik "Tambah Receiving" untuk memilih.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [page]="detailPage()"
          [pageSize]="detailPageSize"
          [totalItems]="detailTotal()"
          (pageChange)="reloadDetailsAndTotal($event)"
        />
      </section>
    </div>

    <!-- Search Approved Receivings Modal -->
    <app-dialog
      [visible]="receiveModalVisible()"
      (visibleChange)="receiveModalVisible.set($event)"
      title="Pilih Dokumen Receiving (Approved)"
      [subtitle]="'Supplier: ' + (supplierDetail()?.name || '')"
      maxWidth="44rem"
    >
      <form (ngSubmit)="loadEligibleReceives(1)" class="flex gap-2 mb-4">
        <input
          type="text"
          name="rvSearch"
          [ngModel]="rvSearchQuery()"
          (ngModelChange)="rvSearchQuery.set($event)"
          placeholder="Cari nomor Receiving..."
          class="app-input !h-9 flex-1"
        />
        <button type="submit" class="btn-brand-gradient !h-9 !py-0 inline-flex items-center gap-1.5 text-xs">
          <svg lucideSearch [size]="14"></svg>
          <span>Cari</span>
        </button>
      </form>

      <div class="overflow-x-auto rounded-xl border border-slate-200/70">
        <table class="app-table">
          <thead>
            <tr>
              <th>No. Receiving</th>
              <th>Tanggal</th>
              <th class="!text-right">Grand Total</th>
              <th class="w-28 !text-center">Alokasi</th>
            </tr>
          </thead>
          <tbody>
            @if (loadingEligible()) {
              <tr><td colspan="4" class="text-center py-6 text-xs text-slate-400">Memuat daftar Receiving...</td></tr>
            } @else {
              @for (rv of eligibleReceives(); track rv.id) {
                <tr>
                  <td class="font-mono text-xs font-bold" style="color: var(--brand-primary)">{{ rv.receiveNo }}</td>
                  <td class="text-xs text-slate-600">{{ rv.receiveDate | date: 'dd MMM yyyy' }}</td>
                  <td class="text-right font-bold text-xs">Rp {{ (rv.grandTotal || rv.total || 0) | number: '1.0-0' }}</td>
                  <td class="text-center">
                    <button
                      type="button"
                      (click)="allocateReceive(rv)"
                      [disabled]="allocatingId() === rv.id"
                      class="btn-brand-gradient !px-3 !py-1 text-[11px] disabled:opacity-50"
                    >
                      {{ allocatingId() === rv.id ? '...' : 'Pilih' }}
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="text-center py-8 text-xs text-slate-400">Tidak ada Receiving berstatus Approved yang belum dibayar untuk supplier ini.</td></tr>
              }
            }
          </tbody>
        </table>
      </div>

      <app-pagination
        [page]="rvSearchPage()"
        [pageSize]="10"
        [totalItems]="rvSearchTotal()"
        (pageChange)="loadEligibleReceives($event)"
      />
    </app-dialog>
  `,
})
export class PaymentSupplierEditComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly service = inject(PaymentSupplierService);
  private readonly receivingService = inject(ReceivingService);
  private readonly supplierService = inject(SupplierService);
  private readonly lookupService = inject(LookupService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly suppliers = signal<Supplier[]>([]);
  readonly paymentTypes = signal<Lookup[]>([]);
  readonly supplierDetail = signal<Supplier | null>(null);
  readonly busy = signal(false);

  readonly paymentId = signal<number>(0);
  readonly paymentNo = signal<string>('');
  readonly paymentDate = signal<string>(DateApiUtil.toYmd());
  readonly supplierId = signal<number>(0);
  readonly paymentTypeId = signal<number>(0);
  readonly paymentReff = signal<string>('');
  readonly note = signal<string>('');
  readonly total = signal<number>(0);
  readonly status = signal<number>(0);

  readonly isEditable = computed(() => this.status() === 0 || this.status() === 1 || this.status() === 10);

  readonly details = signal<PaymentSupplierDetail[]>([]);
  readonly detailPage = signal(1);
  readonly detailPageSize = APP_DEFAULTS.pageSize;
  readonly detailTotal = signal(0);

  // Receive picker modal
  readonly receiveModalVisible = signal(false);
  readonly rvSearchQuery = signal('');
  readonly eligibleReceives = signal<Receive[]>([]);
  readonly rvSearchPage = signal(1);
  readonly rvSearchTotal = signal(0);
  readonly loadingEligible = signal(false);
  readonly allocatingId = signal<number | null>(null);

  ngOnInit(): void {
    const paramId = Number(this.route.snapshot.paramMap.get('id') || 0);
    forkJoin({
      suppliers: this.supplierService.filter('', 1, 10000).pipe(catchError(() => of(null))),
      paymentTypes: this.lookupService.findByGroupName('Payment type').pipe(catchError(() => of(null))),
    }).subscribe(({ suppliers, paymentTypes }) => {
      const ptList = paymentTypes?.contents ?? [];
      this.suppliers.set(suppliers?.contents ?? []);
      this.paymentTypes.set(ptList);

      if (paramId > 0) {
        this.loadExisting(paramId);
      } else {
        this.paymentTypeId.set(ptList[0]?.id ?? 0);
      }
    });
  }

  private loadExisting(id: number): void {
    forkJoin({
      header: this.service.findById(id),
      details: this.service.getDetails(id, 1, this.detailPageSize),
    }).subscribe({
      next: ({ header, details }) => {
        this.applyHeader(header);
        this.details.set(details?.contents ?? []);
        this.detailTotal.set(details?.totalRow ?? 0);
        this.detailPage.set(1);
        if (header.supplierId) {
          this.loadSupplierBank(header.supplierId);
        }
      },
      error: () => {
        this.toast.error('Gagal', 'Dokumen pembayaran supplier tidak ditemukan.');
        this.backToList();
      },
    });
  }

  private applyHeader(ps: PaymentSupplier): void {
    this.paymentId.set(ps.id);
    this.paymentNo.set(ps.paymentNo ?? '');
    this.paymentDate.set(DateApiUtil.parseToYmd(ps.paymentDate) || DateApiUtil.toYmd());
    this.supplierId.set(ps.supplierId ?? 0);
    this.paymentTypeId.set(ps.paymentTypeId || this.paymentTypes()[0]?.id || 0);
    this.paymentReff.set(ps.paymentReff ?? '');
    this.note.set(ps.note ?? '');
    this.total.set(Number(ps.total) || 0);
    this.status.set(ps.status ?? 10);
  }

  private applySaveResult(res: PaymentSupplier): void {
    const isNew = this.paymentId() === 0 && res.id > 0;
    if (res.id) this.paymentId.set(res.id);
    if (res.paymentNo) this.paymentNo.set(res.paymentNo);
    if (res.status !== undefined) this.status.set(res.status);
    if (isNew) {
      this.location.replaceState(`/main/payment-supplier/${res.id}`);
    }
  }

  onSupplierChange(suppId: number): void {
    this.supplierId.set(suppId);
    if (suppId > 0) {
      this.loadSupplierBank(suppId);
    } else {
      this.supplierDetail.set(null);
    }
  }

  private loadSupplierBank(suppId: number): void {
    this.supplierService.findById(suppId).subscribe({
      next: (res) => this.supplierDetail.set(res?.contents ?? null),
    });
  }

  private buildHeaderPayload(): Partial<PaymentSupplier> {
    return {
      id: this.paymentId(),
      paymentNo: this.paymentNo(),
      paymentDate: DateApiUtil.toIsoWib(this.paymentDate()),
      supplierId: Number(this.supplierId()),
      paymentTypeId: Number(this.paymentTypeId()) || this.paymentTypes()[0]?.id || 0,
      paymentReff: this.paymentReff().trim(),
      note: this.note().trim(),
      total: this.total(),
      status: this.status() || 10,
    };
  }

  saveHeader(silent = false): void {
    if (!this.supplierId()) {
      this.toast.warning('Supplier Kosong', 'Pilih Supplier terlebih dahulu.');
      return;
    }
    this.busy.set(true);
    this.service
      .saveHeader(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00' || res?.id) {
            this.applySaveResult(res);
            if (!silent) {
              this.toast.success('Draft Tersimpan', `Pembayaran ${res.paymentNo || ''} tersimpan.`);
            }
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal menyimpan header.');
          }
        },
      });
  }

  openReceivePicker(): void {
    if (!this.supplierId()) {
      this.toast.warning('Supplier Kosong', 'Pilih Supplier terlebih dahulu.');
      return;
    }

    // Ensure header exists before allocating receives
    if (this.paymentId() === 0) {
      this.busy.set(true);
      this.service
        .saveHeader(this.buildHeaderPayload())
        .pipe(finalize(() => this.busy.set(false)))
        .subscribe({
          next: (hdr) => {
            if (hdr?.id) {
              this.applySaveResult(hdr);
              this.rvSearchQuery.set('');
              this.receiveModalVisible.set(true);
              this.loadEligibleReceives(1);
            } else {
              this.toast.error('Gagal', hdr?.errDesc || 'Gagal membuat draft pembayaran.');
            }
          },
        });
      return;
    }

    this.rvSearchQuery.set('');
    this.receiveModalVisible.set(true);
    this.loadEligibleReceives(1);
  }

  loadEligibleReceives(page = 1): void {
    this.loadingEligible.set(true);
    this.receivingService
      .filter(
        {
          supplierId: Number(this.supplierId()),
          supplierName: this.supplierDetail()?.name ?? '',
          receiveNumber: this.rvSearchQuery().trim(),
          status: 20,
        },
        page,
        10
      )
      .pipe(finalize(() => this.loadingEligible.set(false)))
      .subscribe({
        next: (res) => {
          this.eligibleReceives.set(res?.contents ?? []);
          this.rvSearchTotal.set(res?.totalRow ?? 0);
          this.rvSearchPage.set(page);
        },
        error: () => this.eligibleReceives.set([]),
      });
  }

  allocateReceive(rv: Receive): void {
    this.allocatingId.set(rv.id);
    this.service
      .addDetail({
        id: 0,
        paymentSupplierId: this.paymentId(),
        receiveId: rv.id,
        total: rv.grandTotal || rv.total || 0,
      })
      .pipe(finalize(() => this.allocatingId.set(null)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Dialokasikan', `Receiving ${rv.receiveNo} ditambahkan.`);
            this.loadEligibleReceives(this.rvSearchPage());
            this.reloadDetailsAndTotal(1);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Receiving gagal ditambahkan.');
          }
        },
      });
  }

  reloadDetailsAndTotal(page = this.detailPage()): void {
    const id = this.paymentId();
    if (!id) return;
    forkJoin({
      header: this.service.findById(id),
      details: this.service.getDetails(id, page, this.detailPageSize),
    }).subscribe({
      next: ({ header, details }) => {
        this.total.set(Number(header?.total) || 0);
        this.details.set(details?.contents ?? []);
        this.detailTotal.set(details?.totalRow ?? 0);
        this.detailPage.set(page);
      },
    });
  }

  async deleteDetail(d: PaymentSupplierDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Hapus Alokasi Receiving',
      message: `Lepaskan "${d.receive?.receiveNo || '#' + d.receiveId}" dari pembayaran ini?`,
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;

    this.service.deleteDetail(d.id).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success('Dihapus', 'Alokasi Receiving dihapus.');
          this.reloadDetailsAndTotal(1);
        } else {
          this.toast.error('Gagal', res?.errDesc || 'Gagal menghapus alokasi.');
        }
      },
    });
  }

  printReceiving(receiveId: number): void {
    this.receivingService.printPdf(receiveId).subscribe({
      next: (blob) => FileDownloadUtil.openPdfBlob(blob),
    });
  }

  async approvePayment(): Promise<void> {
    if (!this.paymentId() || this.detailTotal() === 0) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Approve Pembayaran Supplier',
      message: `Approve pembayaran ${this.paymentNo()} sebesar Rp ${Math.round(this.total()).toLocaleString('id-ID')}? Seluruh Receiving terkait akan ditandai lunas (Paid).`,
      confirmLabel: 'Ya, Approve',
      variant: 'primary',
    });
    if (!ok) return;

    this.busy.set(true);
    this.service
      .approve(this.buildHeaderPayload())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Pembayaran Approved', `Pembayaran ${this.paymentNo()} selesai diproses.`);
            this.loadExisting(this.paymentId());
          } else {
            this.toast.error('Gagal Approve', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  backToList(): void {
    this.router.navigate(['/main/payment-supplier']);
  }
}

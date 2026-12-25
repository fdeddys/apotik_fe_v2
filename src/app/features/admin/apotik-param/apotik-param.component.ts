import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { LucideCheck, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import { ParameterItem } from '../../../core/api/api.models';
import { AppConfigService } from '../../../core/config/app-config.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ApotikParamService } from './apotik-param.service';

interface EditableParam extends ParameterItem {
  originalValue: string;
  saving?: boolean;
}

@Component({
  selector: 'app-apotik-param',
  standalone: true,
  imports: [FormsModule, LucideCheck, LucideRefreshCw, LucideSearch],
  templateUrl: './apotik-param.component.html',
})
export class ApotikParamComponent implements OnInit {
  private readonly paramService = inject(ApotikParamService);
  private readonly appConfig = inject(AppConfigService);
  private readonly toast = inject(ToastService);

  readonly params = signal<EditableParam[]>([]);
  readonly loading = signal(false);
  readonly searchQuery = signal('');

  readonly filteredParams = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.params();
    return this.params().filter(
      (p) => p.name.toLowerCase().includes(q) || (p.value ?? '').toLowerCase().includes(q)
    );
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.paramService
      .getAll()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (rows) => {
          const list = (rows ?? []).map((r) => ({
            ...r,
            value: r.value ?? '',
            originalValue: r.value ?? '',
            saving: false,
          }));
          this.params.set(list);
        },
        error: () => {
          this.params.set([]);
        },
      });
  }

  isDirty(param: EditableParam): boolean {
    return param.value !== param.originalValue;
  }

  saveParam(param: EditableParam): void {
    const trimmedName = (param.name ?? '').toLowerCase();
    const trimmedVal = String(param.value ?? '').trim();

    if (
      (trimmedName === 'tax' || trimmedName === 'total_record_product') &&
      (trimmedVal === '' || isNaN(Number(trimmedVal)) || Number(trimmedVal) < 0)
    ) {
      this.toast.warning(
        'Nilai Tidak Valid',
        `Parameter "${param.name}" harus berupa angka yang valid.`
      );
      return;
    }

    param.saving = true;
    this.paramService
      .update({
        id: param.id,
        name: param.name,
        value: trimmedVal,
      })
      .pipe(finalize(() => (param.saving = false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            param.value = trimmedVal;
            param.originalValue = trimmedVal;

            // Immediately sync runtime app signals so user doesn't need to re-login
            this.appConfig.syncParam(param.name, trimmedVal);

            this.toast.success('Parameter Disimpan', `"${param.name}" diperbarui menjadi "${trimmedVal}".`);
            this.loadAll();
          } else {
            this.toast.error('Gagal Menyimpan', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }
}

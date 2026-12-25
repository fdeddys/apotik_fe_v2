import { Component, inject, input, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';
import { AppDialogComponent } from '../../shared/ui/dialog/app-dialog.component';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/ui/toast/toast.service';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const newPass = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  if (!newPass || !confirm) return null;
  return newPass === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-change-password-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, AppDialogComponent],
  template: `
    <app-dialog
      [visible]="visible()"
      (visibleChange)="onVisibleChange($event)"
      title="Update Password"
      subtitle="Password baru minimal 8 karakter dan akan dienkripsi sebelum dikirim."
      maxWidth="28rem"
    >
      <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Password Lama</label>
          <input
            type="password"
            formControlName="oldPassword"
            placeholder="Masukkan password saat ini"
            class="app-input"
          />
          @if (form.controls.oldPassword.touched && form.controls.oldPassword.invalid) {
            <span class="text-[11px] text-rose-600">Password lama wajib diisi.</span>
          }
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Password Baru</label>
          <input
            type="password"
            formControlName="newPassword"
            placeholder="Minimal 8 karakter"
            class="app-input"
          />
          @if (form.controls.newPassword.touched && form.controls.newPassword.errors?.['required']) {
            <span class="text-[11px] text-rose-600">Password baru wajib diisi.</span>
          } @else if (form.controls.newPassword.touched && form.controls.newPassword.errors?.['minlength']) {
            <span class="text-[11px] text-rose-600">Password baru minimal 8 karakter.</span>
          }
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-700">Konfirmasi Password Baru</label>
          <input
            type="password"
            formControlName="confirmPassword"
            placeholder="Ulangi password baru"
            class="app-input"
          />
          @if (form.controls.confirmPassword.touched && form.errors?.['passwordMismatch']) {
            <span class="text-[11px] text-rose-600">Konfirmasi password tidak cocok.</span>
          }
        </div>
      </form>

      <div dialogFooter class="flex justify-end gap-2">
        <button
          type="button"
          (click)="onVisibleChange(false)"
          [disabled]="submitting()"
          class="btn-secondary-outline"
        >
          Batal
        </button>
        <button
          type="button"
          (click)="submit()"
          [disabled]="form.invalid || submitting()"
          class="btn-brand-gradient text-xs disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {{ submitting() ? 'Menyimpan...' : 'Simpan Password' }}
        </button>
      </div>
    </app-dialog>
  `,
})
export class ChangePasswordDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly visible = input<boolean>(false);
  readonly visibleChange = output<boolean>();
  readonly submitting = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      oldPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: [passwordMatchValidator] }
  );

  onVisibleChange(open: boolean): void {
    if (!open) {
      this.form.reset();
    }
    this.visibleChange.emit(open);
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const { oldPassword, newPassword } = this.form.getRawValue();
    this.submitting.set(true);

    this.authService
      .changePassword(oldPassword, newPassword)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success('Berhasil', 'Password berhasil diperbarui.');
            this.onVisibleChange(false);
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal memperbarui password.');
          }
        },
        error: () => {
          // Handled globally by authInterceptor
        },
      });
  }
}

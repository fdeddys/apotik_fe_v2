import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  LucideAlertCircle,
  LucideEye,
  LucideEyeOff,
  LucideLock,
  LucideLogIn,
  LucideUser,
} from '@lucide/angular';
import { APP_BRANDING } from '../../../core/config/app-branding.config';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    LucideUser,
    LucideLock,
    LucideEye,
    LucideEyeOff,
    LucideLogIn,
    LucideAlertCircle,
  ],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly branding = APP_BRANDING;
  readonly apiEndpoint = environment.apiEndpoint;
  readonly showPassword = signal(false);
  readonly submitting = signal(false);
  readonly errorMessage = signal<string>('');

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  submit(): void {
    this.errorMessage.set('');
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const { username, password } = this.form.getRawValue();
    this.submitting.set(true);

    this.authService
      .login(username, password)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (result) => {
          if (result.success) {
            this.toast.success('Login Berhasil', `Selamat datang, ${this.authService.currentUser()}!`);
            const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/main';
            this.router.navigateByUrl(returnUrl);
          } else {
            this.errorMessage.set(result.message || 'Username atau password tidak valid.');
          }
        },
        error: () => {
          this.errorMessage.set(
            `Gagal terhubung ke server (${this.apiEndpoint}). Pastikan backend apotik_be sudah berjalan.`
          );
        },
      });
  }
}

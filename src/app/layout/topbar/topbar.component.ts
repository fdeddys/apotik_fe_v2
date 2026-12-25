import { Component, computed, inject, output, signal } from '@angular/core';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import {
  LucideChevronDown,
  LucideKeyRound,
  LucideLogOut,
  LucideMenu,
  LucidePalette,
  LucideTag,
} from '@lucide/angular';
import { APP_BRANDING } from '../../core/config/app-branding.config';
import { AppConfigService } from '../../core/config/app-config.service';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme/theme.service';
import { ThemePresetId } from '../../core/theme/theme.config';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [
    OverlayModule,
    LucideMenu,
    LucidePalette,
    LucideChevronDown,
    LucideKeyRound,
    LucideLogOut,
    LucideTag,
  ],
  templateUrl: './topbar.component.html',
})
export class TopbarComponent {
  readonly themeService = inject(ThemeService);
  readonly authService = inject(AuthService);
  readonly appConfig = inject(AppConfigService);
  private readonly toast = inject(ToastService);

  readonly branding = APP_BRANDING;
  readonly envName = environment.environmentName;

  readonly mobileMenuClick = output<void>();
  readonly openChangePassword = output<void>();

  readonly themeMenuOpen = signal(false);
  readonly profileMenuOpen = signal(false);

  readonly versionDisplay = computed(() => {
    const be = this.appConfig.backendVersion();
    return be ? `${this.branding.appVersion} · BE ${be}` : this.branding.appVersion;
  });

  readonly popoverPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 },
  ];

  selectTheme(presetId: ThemePresetId): void {
    this.themeService.setPreset(presetId);
    this.themeMenuOpen.set(false);
    this.toast.success(
      `Tema: ${this.themeService.activePreset().label}`,
      'Tampilan warna diperbarui.'
    );
  }

  onChangePasswordClick(): void {
    this.profileMenuOpen.set(false);
    this.openChangePassword.emit();
  }

  onLogoutClick(): void {
    this.profileMenuOpen.set(false);
    this.authService.logout(true);
    this.toast.info('Logout Berhasil', 'Anda telah keluar dari sesi aplikasi.');
  }
}

import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TopbarComponent } from '../topbar/topbar.component';
import { ChangePasswordDialogComponent } from '../change-password-dialog/change-password-dialog.component';
import { MenuService } from '../../core/menu/menu.service';
import { AppConfigService } from '../../core/config/app-config.service';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    SidebarComponent,
    TopbarComponent,
    ChangePasswordDialogComponent,
  ],
  template: `
    <div class="min-h-screen flex bg-[#f4f6f9]">
      <app-sidebar
        [collapsed]="sidebarCollapsed()"
        [mobileOpen]="mobileSidebarOpen()"
        (collapsedToggle)="sidebarCollapsed.set(!sidebarCollapsed())"
        (mobileClose)="mobileSidebarOpen.set(false)"
      />

      <div class="flex-1 min-w-0 flex flex-col">
        <app-topbar
          (mobileMenuClick)="mobileSidebarOpen.set(true)"
          (openChangePassword)="changePasswordOpen.set(true)"
        />

        <main class="flex-1 px-4 sm:px-6 md:px-8 -mt-16 pb-10">
          <router-outlet />
        </main>
      </div>
    </div>

    <app-change-password-dialog
      [visible]="changePasswordOpen()"
      (visibleChange)="changePasswordOpen.set($event)"
    />
  `,
})
export class MainLayoutComponent implements OnInit {
  private readonly menuService = inject(MenuService);
  private readonly appConfig = inject(AppConfigService);

  readonly sidebarCollapsed = signal(false);
  readonly mobileSidebarOpen = signal(false);
  readonly changePasswordOpen = signal(false);

  ngOnInit(): void {
    this.menuService.loadUserMenu();
    this.appConfig.loadRuntimeParams();
    this.appConfig.loadBackendVersion();
  }
}

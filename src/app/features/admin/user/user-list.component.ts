import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  LucideCopy,
  LucideKeyRound,
  LucidePlus,
  LucideRotateCcw,
  LucideSearch,
} from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ConfirmDialogService } from '../../../shared/ui/confirm-dialog/confirm-dialog.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import { AppStatusBadgeComponent } from '../../../shared/ui/status-badge/app-status-badge.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { Role } from '../role/role.model';
import { RoleService } from '../role/role.service';
import { AppUser } from './user.model';
import { UserService } from './user.service';

@Component({
  selector: 'app-user-list',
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
    LucideKeyRound,
    LucideCopy,
  ],
  templateUrl: './user-list.component.html',
})
export class UserListComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly roleService = inject(RoleService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];

  readonly users = signal<AppUser[]>([]);
  readonly roles = signal<Role[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly resetting = signal(false);

  readonly searchName = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  readonly dialogVisible = signal(false);
  readonly editingUser = signal<AppUser | null>(null);
  readonly generatedPasswordBanner = signal<{ username: string; password: string } | null>(null);

  readonly form = this.fb.nonNullable.group({
    id: [0],
    userName: ['', [Validators.required, Validators.maxLength(50)]],
    firstName: ['', [Validators.maxLength(100)]],
    lastName: ['', [Validators.maxLength(100)]],
    email: ['', [Validators.maxLength(50)]],
    roleId: [0, [Validators.required, Validators.min(1)]],
  });

  ngOnInit(): void {
    this.loadRoles();
    this.loadData();
  }

  loadRoles(): void {
    this.roleService.filter('', 1, 1000).subscribe({
      next: (res) => {
        this.roles.set(res?.contents ?? []);
      },
    });
  }

  loadData(): void {
    this.loading.set(true);
    this.userService
      .filter(this.searchName().trim(), this.page(), this.pageSize())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.users.set(res?.contents ?? []);
          this.totalItems.set(res?.totalRow ?? 0);
        },
        error: () => {
          this.users.set([]);
        },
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

  onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    this.loadData();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(Number(size));
    this.page.set(1);
    this.loadData();
  }

  openCreate(): void {
    this.editingUser.set(null);
    const defaultRoleId = this.roles()[0]?.id ?? 0;
    this.form.reset({
      id: 0,
      userName: '',
      firstName: '',
      lastName: '',
      email: '',
      roleId: defaultRoleId,
    });
    this.dialogVisible.set(true);
  }

  openEdit(user: AppUser): void {
    this.editingUser.set(user);
    this.form.reset({
      id: user.id,
      userName: user.userName ?? '',
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email: user.email ?? '',
      roleId: user.roleId ?? user.role?.id ?? 0,
    });
    this.dialogVisible.set(true);
  }

  getRowActions(user: AppUser): RowActionItem[] {
    return [
      {
        label: 'Edit User',
        action: () => this.openEdit(user),
      },
      {
        label: 'Reset Password',
        dividerBefore: true,
        danger: true,
        action: () => this.confirmResetPassword(user),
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

    this.userService
      .save({
        id: raw.id,
        userName: raw.userName.trim(),
        firstName: raw.firstName.trim(),
        lastName: raw.lastName.trim(),
        email: raw.email.trim(),
        roleId: Number(raw.roleId),
        role: null,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.dialogVisible.set(false);
            if (raw.id === 0 && res.contents?.email) {
              // Backend returns the newly generated initial password in contents.email
              this.generatedPasswordBanner.set({
                username: raw.userName.trim(),
                password: res.contents.email,
              });
              this.toast.success('User Dibuat', `User "${raw.userName.trim()}" berhasil dibuat.`);
            } else {
              this.toast.success('User Diperbarui', `Data user "${raw.userName.trim()}" tersimpan.`);
            }
            this.loadData();
          } else {
            this.toast.error('Gagal Menyimpan', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  async confirmResetPassword(user: AppUser): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Reset Password User',
      message: `Password untuk user "${user.userName}" akan di-reset dan diganti password acak baru. Lanjutkan?`,
      confirmLabel: 'Ya, Reset Password',
      cancelLabel: 'Batal',
      variant: 'warning',
    });

    if (!ok) return;

    this.resetting.set(true);
    this.userService
      .resetPassword(user.id)
      .pipe(finalize(() => this.resetting.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00' && res.contents) {
            this.generatedPasswordBanner.set({
              username: user.userName,
              password: String(res.contents),
            });
            this.toast.success('Password Direset', `Password baru untuk "${user.userName}" siap disalin.`);
          } else {
            this.toast.error('Gagal Reset Password', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  copyPassword(password: string): void {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(password).then(() => {
        this.toast.info('Disalin', 'Password berhasil disalin ke clipboard.');
      });
    }
  }
}

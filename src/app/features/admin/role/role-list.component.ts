import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { LucidePlus, LucideRotateCcw, LucideSearch } from '@lucide/angular';
import { APP_DEFAULTS } from '../../../core/config/app-branding.config';
import { MenuService } from '../../../core/menu/menu.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AppDialogComponent } from '../../../shared/ui/dialog/app-dialog.component';
import { AppPaginationComponent } from '../../../shared/ui/pagination/app-pagination.component';
import {
  AppActionMenuComponent,
  RowActionItem,
} from '../../../shared/ui/action-menu/app-action-menu.component';
import { Role, RoleMenuDto } from './role.model';
import { RoleService } from './role.service';

@Component({
  selector: 'app-role-list',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    AppDialogComponent,
    AppPaginationComponent,
    AppActionMenuComponent,
    LucidePlus,
    LucideSearch,
    LucideRotateCcw,
  ],
  templateUrl: './role-list.component.html',
})
export class RoleListComponent implements OnInit {
  private readonly roleService = inject(RoleService);
  private readonly menuService = inject(MenuService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly pageSizeOptions = [...APP_DEFAULTS.pageSizeOptions];

  readonly roles = signal<Role[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);

  readonly searchName = signal('');
  readonly page = signal(1);
  readonly pageSize = signal<number>(APP_DEFAULTS.pageSize);
  readonly totalItems = signal(0);

  readonly dialogVisible = signal(false);
  readonly editingRole = signal<Role | null>(null);
  readonly roleMenus = signal<RoleMenuDto[]>([]);
  readonly loadingMenus = signal(false);
  readonly updatingMenuId = signal<number | null>(null);

  readonly form = this.fb.nonNullable.group({
    id: [0],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(250)]],
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.roleService
      .filter(this.searchName().trim(), this.page(), this.pageSize())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.roles.set(res?.contents ?? []);
          this.totalItems.set(res?.totalRow ?? 0);
        },
        error: () => {
          this.roles.set([]);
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
    this.editingRole.set(null);
    this.roleMenus.set([]);
    this.form.reset({ id: 0, name: '', description: '' });
    this.dialogVisible.set(true);
  }

  openEdit(role: Role): void {
    this.editingRole.set(role);
    this.form.reset({
      id: role.id,
      name: role.name ?? '',
      description: role.description ?? '',
    });
    this.dialogVisible.set(true);
    this.loadRoleMenus(role.id);
  }

  loadRoleMenus(roleId: number): void {
    this.loadingMenus.set(true);
    this.roleService
      .getMenusByRole(roleId)
      .pipe(finalize(() => this.loadingMenus.set(false)))
      .subscribe({
        next: (rows) => {
          this.roleMenus.set(rows ?? []);
        },
        error: () => {
          this.roleMenus.set([]);
        },
      });
  }

  isParentMenu(rm: RoleMenuDto): boolean {
    const pid = rm.parentId ?? rm.parentid ?? 0;
    return pid === 0;
  }

  toggleMenuStatus(rm: RoleMenuDto): void {
    const role = this.editingRole();
    if (!role || this.updatingMenuId() !== null) return;

    const nextStatus = rm.status === 1 ? 0 : 1;
    this.updatingMenuId.set(rm.menuId);

    this.roleService
      .updateRoleMenuStatus(rm.menuId, role.id, nextStatus)
      .pipe(finalize(() => this.updatingMenuId.set(null)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.roleMenus.update((list) =>
              list.map((item) =>
                item.menuId === rm.menuId ? { ...item, status: nextStatus } : item
              )
            );
            this.toast.success(
              'Akses Menu Diperbarui',
              `"${rm.menuDescription}" diubah menjadi ${nextStatus === 1 ? 'Aktif' : 'Nonaktif'}.`
            );
            this.menuService.loadUserMenu();
          } else {
            this.toast.error('Gagal', res?.errDesc || 'Gagal memperbarui akses menu.');
          }
        },
      });
  }

  getRowActions(role: Role): RowActionItem[] {
    return [
      {
        label: 'Edit Role & Menu',
        action: () => this.openEdit(role),
      },
      {
        label: 'Buka di Access Matrix',
        action: () =>
          this.router.navigate(['/main/access-matrix'], { queryParams: { roleId: role.id } }),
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

    const isNew = raw.id === 0;
    const req$ = isNew
      ? this.roleService.create({
          id: 0,
          name: raw.name.trim(),
          description: raw.description.trim(),
          isSuper: 0,
          type: 0,
        })
      : this.roleService.update({
          id: raw.id,
          name: raw.name.trim(),
          description: raw.description.trim(),
          isSuper: this.editingRole()?.isSuper ?? 0,
          type: this.editingRole()?.type ?? 0,
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (res) => {
        if (res?.errCode === '00') {
          this.toast.success(
            'Berhasil',
            isNew ? 'Role baru berhasil dibuat.' : 'Data role berhasil diperbarui.'
          );
          this.dialogVisible.set(false);
          this.loadData();
        } else {
          this.toast.error('Gagal Menyimpan', res?.errDesc || 'Terjadi kesalahan.');
        }
      },
    });
  }
}

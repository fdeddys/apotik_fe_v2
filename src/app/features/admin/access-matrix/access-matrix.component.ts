import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import {
  LucideCheckSquare,
  LucideChevronDown,
  LucideChevronRight,
  LucideSave,
  LucideSearch,
  LucideSquare,
} from '@lucide/angular';
import { UserMenuItem } from '../../../core/api/api.models';
import { MenuService } from '../../../core/menu/menu.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { Role } from '../role/role.model';
import { RoleService } from '../role/role.service';

interface MatrixTreeNode {
  id: number;
  name: string;
  description: string;
  parentId: number;
  children: MatrixTreeNode[];
}

@Component({
  selector: 'app-access-matrix',
  standalone: true,
  imports: [
    FormsModule,
    LucideSave,
    LucideSearch,
    LucideChevronDown,
    LucideChevronRight,
    LucideCheckSquare,
    LucideSquare,
  ],
  templateUrl: './access-matrix.component.html',
})
export class AccessMatrixComponent implements OnInit {
  private readonly roleService = inject(RoleService);
  private readonly menuService = inject(MenuService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly roles = signal<Role[]>([]);
  readonly selectedRoleId = signal<number>(0);
  readonly allMenus = signal<UserMenuItem[]>([]);
  readonly treeNodes = signal<MatrixTreeNode[]>([]);
  readonly checkedIds = signal<Set<number>>(new Set());
  readonly collapsedIds = signal<Set<number>>(new Set());

  readonly menuFilter = signal('');
  readonly loadingInit = signal(false);
  readonly loadingRoleMenus = signal(false);
  readonly saving = signal(false);

  private parentMap = new Map<number, number>();

  readonly filteredTree = computed(() => {
    const q = this.menuFilter().trim().toLowerCase();
    const roots = this.treeNodes();
    if (!q) return roots;

    const filterNodes = (nodes: MatrixTreeNode[]): MatrixTreeNode[] => {
      const result: MatrixTreeNode[] = [];
      for (const n of nodes) {
        const filteredChildren = filterNodes(n.children);
        const selfMatch =
          (n.description || '').toLowerCase().includes(q) ||
          (n.name || '').toLowerCase().includes(q);
        if (selfMatch || filteredChildren.length > 0) {
          result.push({
            ...n,
            children: selfMatch ? n.children : filteredChildren,
          });
        }
      }
      return result;
    };

    return filterNodes(roots);
  });

  readonly checkedCount = computed(() => this.checkedIds().size);

  ngOnInit(): void {
    this.loadInitialData();
  }

  private loadInitialData(): void {
    this.loadingInit.set(true);
    const queryRoleId = Number(this.route.snapshot.queryParamMap.get('roleId') || 0);

    forkJoin({
      rolesRes: this.roleService.filter('', 1, 1000),
      menus: this.roleService.getAllActiveMenus(),
    })
      .pipe(finalize(() => this.loadingInit.set(false)))
      .subscribe({
        next: ({ rolesRes, menus }) => {
          const roleList = rolesRes?.contents ?? [];
          const menuList = menus ?? [];

          this.roles.set(roleList);
          this.allMenus.set(menuList);
          this.treeNodes.set(this.buildTree(menuList));

          const initialRole =
            roleList.find((r) => r.id === queryRoleId)?.id ?? roleList[0]?.id ?? 0;
          if (initialRole > 0) {
            this.selectedRoleId.set(initialRole);
            this.loadPermissionsForRole(initialRole);
          }
        },
      });
  }

  onRoleChange(roleId: number): void {
    const id = Number(roleId);
    this.selectedRoleId.set(id);
    if (id > 0) {
      this.loadPermissionsForRole(id);
    } else {
      this.checkedIds.set(new Set());
    }
  }

  loadPermissionsForRole(roleId: number): void {
    this.loadingRoleMenus.set(true);
    // Clear previous selection immediately so empty roles never show stale checks
    this.checkedIds.set(new Set());

    this.roleService
      .getMenusByRole(roleId)
      .pipe(finalize(() => this.loadingRoleMenus.set(false)))
      .subscribe({
        next: (rows) => {
          const activeSet = new Set<number>();
          for (const row of rows ?? []) {
            // Only mark menus that are genuinely active (status === 1)
            if (row.status === 1) {
              activeSet.add(row.menuId);
            }
          }
          this.checkedIds.set(activeSet);
        },
      });
  }

  isCollapsed(id: number): boolean {
    return this.collapsedIds().has(id);
  }

  toggleCollapse(id: number): void {
    this.collapsedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  isChecked(node: MatrixTreeNode): boolean {
    const checked = this.checkedIds();
    if (node.children.length === 0) {
      return checked.has(node.id);
    }
    const leaves = this.collectLeafIds(node);
    return leaves.length > 0 && leaves.every((id) => checked.has(id));
  }

  isIndeterminate(node: MatrixTreeNode): boolean {
    if (node.children.length === 0) return false;
    const checked = this.checkedIds();
    const leaves = this.collectLeafIds(node);
    const count = leaves.filter((id) => checked.has(id)).length;
    return count > 0 && count < leaves.length;
  }

  toggleNode(node: MatrixTreeNode): void {
    const currentlyChecked = this.isChecked(node);
    const next = new Set(this.checkedIds());
    const targetIds = this.collectAllIds(node);

    if (currentlyChecked) {
      for (const id of targetIds) next.delete(id);
    } else {
      for (const id of targetIds) next.add(id);
      // Also ensure ancestors are marked
      let pid = this.parentMap.get(node.id) ?? 0;
      while (pid > 0) {
        next.add(pid);
        pid = this.parentMap.get(pid) ?? 0;
      }
    }

    // Clean up parent IDs that have no remaining checked descendants
    this.syncParents(this.treeNodes(), next);
    this.checkedIds.set(next);
  }

  selectAll(): void {
    const all = new Set<number>(this.allMenus().map((m) => m.id));
    this.checkedIds.set(all);
  }

  clearAll(): void {
    this.checkedIds.set(new Set());
  }

  save(): void {
    const roleId = this.selectedRoleId();
    if (!roleId) {
      this.toast.warning('Role Belum Dipilih', 'Silakan pilih role terlebih dahulu.');
      return;
    }

    // Assemble deduplicated menuIds including required ancestor parent IDs
    const finalIds = new Set<number>();
    for (const id of this.checkedIds()) {
      finalIds.add(id);
      let pid = this.parentMap.get(id) ?? 0;
      while (pid > 0) {
        finalIds.add(pid);
        pid = this.parentMap.get(pid) ?? 0;
      }
    }

    if (finalIds.size === 0) {
      this.toast.warning(
        'Menu Kosong',
        'Pilih minimal satu menu sebelum menyimpan hak akses.'
      );
      return;
    }

    this.saving.set(true);
    this.roleService
      .saveRoleMenus(roleId, Array.from(finalIds))
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          if (res?.errCode === '00') {
            this.toast.success(
              'Hak Akses Tersimpan',
              `${finalIds.size} menu berhasil disimpan untuk role terpilih.`
            );
            // Refresh current sidebar menu immediately
            this.menuService.loadUserMenu();
          } else {
            this.toast.error('Gagal Menyimpan', res?.errDesc || 'Terjadi kesalahan.');
          }
        },
      });
  }

  private buildTree(items: UserMenuItem[]): MatrixTreeNode[] {
    this.parentMap.clear();
    const map = new Map<number, MatrixTreeNode>();
    for (const item of items) {
      map.set(item.id, {
        id: item.id,
        name: item.name,
        description: item.description,
        parentId: item.parentId,
        children: [],
      });
      if (item.parentId) {
        this.parentMap.set(item.id, item.parentId);
      }
    }

    const roots: MatrixTreeNode[] = [];
    for (const item of items) {
      const node = map.get(item.id)!;
      if (item.parentId && map.has(item.parentId)) {
        map.get(item.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }

  private collectLeafIds(node: MatrixTreeNode): number[] {
    if (node.children.length === 0) return [node.id];
    const ids: number[] = [];
    for (const child of node.children) {
      ids.push(...this.collectLeafIds(child));
    }
    return ids;
  }

  private collectAllIds(node: MatrixTreeNode): number[] {
    const ids = [node.id];
    for (const child of node.children) {
      ids.push(...this.collectAllIds(child));
    }
    return ids;
  }

  private syncParents(nodes: MatrixTreeNode[], checked: Set<number>): boolean {
    let anyInBranch = false;
    for (const node of nodes) {
      if (node.children.length > 0) {
        const hasCheckedChild = this.syncParents(node.children, checked);
        if (hasCheckedChild) {
          checked.add(node.id);
          anyInBranch = true;
        } else {
          checked.delete(node.id);
        }
      } else if (checked.has(node.id)) {
        anyInBranch = true;
      }
    }
    return anyInBranch;
  }
}

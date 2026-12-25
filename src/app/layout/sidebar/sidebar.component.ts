import { Component, effect, inject, input, output, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import {
  LucideChevronDown,
  LucideChevronLeft,
  LucideChevronRight,
  LucideLayoutDashboard,
  LucideRefreshCw,
  LucideX,
} from '@lucide/angular';
import { APP_BRANDING } from '../../core/config/app-branding.config';
import { MenuService } from '../../core/menu/menu.service';
import { MenuTreeNode } from '../../core/api/api.models';
import { AppMenuIconComponent } from '../../shared/ui/menu-icon/app-menu-icon.component';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    AppMenuIconComponent,
    LucideChevronLeft,
    LucideChevronRight,
    LucideChevronDown,
    LucideLayoutDashboard,
    LucideRefreshCw,
    LucideX,
  ],
  templateUrl: './sidebar.component.html',
})
export class SidebarComponent {
  readonly menuService = inject(MenuService);
  private readonly router = inject(Router);

  readonly branding = APP_BRANDING;
  readonly collapsed = input<boolean>(false);
  readonly mobileOpen = input<boolean>(false);
  readonly collapsedToggle = output<void>();
  readonly mobileClose = output<void>();

  readonly expandedIds = signal<Set<number>>(new Set());

  constructor() {
    // Auto-expand parent menus containing the active route whenever menu loads or route changes
    effect(() => {
      const tree = this.menuService.menuTree();
      if (tree.length > 0) {
        this.expandForUrl(this.router.url, tree);
      }
    });

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.expandForUrl(e.urlAfterRedirects, this.menuService.menuTree());
        this.mobileClose.emit();
      });
  }

  isExpanded(id: number): boolean {
    return this.expandedIds().has(id);
  }

  toggleNode(node: MenuTreeNode): void {
    if (this.collapsed()) {
      this.collapsedToggle.emit();
      this.expandedIds.update((set) => {
        const next = new Set(set);
        next.add(node.id);
        return next;
      });
      return;
    }

    this.expandedIds.update((set) => {
      const next = new Set(set);
      if (next.has(node.id)) {
        next.delete(node.id);
      } else {
        next.add(node.id);
      }
      return next;
    });
  }

  normalizeLink(link?: string): string {
    if (!link) return '/main';
    const clean = link.replace(/^#?\/?main\/?/, '').replace(/^\//, '');
    return clean ? `/main/${clean}` : '/main';
  }

  private expandForUrl(url: string, nodes: MenuTreeNode[]): boolean {
    let matchedAny = false;
    for (const node of nodes) {
      if (node.children.length > 0) {
        const childMatched = this.expandForUrl(url, node.children);
        if (childMatched) {
          this.expandedIds.update((set) => {
            const next = new Set(set);
            next.add(node.id);
            return next;
          });
          matchedAny = true;
        }
      } else if (node.link) {
        const target = this.normalizeLink(node.link);
        if (url === target || url.startsWith(`${target}/`)) {
          matchedAny = true;
        }
      }
    }
    return matchedAny;
  }
}

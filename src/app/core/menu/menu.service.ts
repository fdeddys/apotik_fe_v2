import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { MenuTreeNode, UserMenuItem } from '../api/api.models';

@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/`;

  readonly menuTree = signal<MenuTreeNode[]>([]);
  readonly allowedRoutes = signal<Set<string>>(new Set());
  readonly isLoading = signal<boolean>(false);
  readonly isLoaded = signal<boolean>(false);
  readonly hasError = signal<boolean>(false);

  private pendingLoad$: Observable<boolean> | null = null;

  loadUserMenu(): void {
    this.ensureLoaded(true).subscribe();
  }

  ensureLoaded(force = false): Observable<boolean> {
    if (!force && this.isLoaded() && !this.hasError()) {
      return of(true);
    }
    if (!force && this.pendingLoad$) {
      return this.pendingLoad$;
    }

    this.isLoading.set(true);
    this.hasError.set(false);

    this.pendingLoad$ = this.http
      .get<UserMenuItem[]>(`${this.apiBase}menu/list-user-menu`)
      .pipe(
        tap((items) => {
          const list = items ?? [];
          this.menuTree.set(this.buildTree(list));
          this.allowedRoutes.set(this.extractAllowedRoutes(list));
          this.isLoaded.set(true);
          this.isLoading.set(false);
          this.pendingLoad$ = null;
        }),
        map(() => true),
        catchError(() => {
          this.hasError.set(true);
          this.isLoading.set(false);
          this.pendingLoad$ = null;
          return of(false);
        }),
        shareReplay(1)
      );

    return this.pendingLoad$;
  }

  hasAccess(url: string): boolean {
    const cleanUrl = this.stripQueryAndHash(url);
    if (cleanUrl === '/main' || cleanUrl === '/main/' || cleanUrl === '/main/404') {
      return true;
    }

    const allowed = this.allowedRoutes();
    if (allowed.has(cleanUrl)) {
      return true;
    }

    // Allow child edit routes like /main/purchase-order/0/12 when /main/purchase-order is granted
    for (const route of allowed) {
      if (cleanUrl.startsWith(`${route}/`)) {
        return true;
      }
    }

    return false;
  }

  normalizeLink(link?: string): string {
    if (!link) return '';
    const clean = link.trim().replace(/^#?\/?main\/?/, '').replace(/^\//, '').replace(/\/+$/, '');
    return clean ? `/main/${clean}` : '';
  }

  clear(): void {
    this.menuTree.set([]);
    this.allowedRoutes.set(new Set());
    this.isLoaded.set(false);
    this.hasError.set(false);
    this.pendingLoad$ = null;
  }

  private stripQueryAndHash(url: string): string {
    return (url || '').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/main';
  }

  private extractAllowedRoutes(items: UserMenuItem[]): Set<string> {
    const set = new Set<string>();
    for (const item of items) {
      const normalized = this.normalizeLink(item.link);
      if (normalized) {
        set.add(normalized);
      }
    }
    return set;
  }

  private buildTree(items: UserMenuItem[]): MenuTreeNode[] {
    if (!items.length) return [];

    const mapNodes = new Map<number, MenuTreeNode>();
    for (const item of items) {
      mapNodes.set(item.id, {
        ...item,
        level: 1,
        children: [],
      });
    }

    const roots: MenuTreeNode[] = [];
    for (const item of items) {
      const node = mapNodes.get(item.id)!;
      if (item.parentId && mapNodes.has(item.parentId)) {
        const parent = mapNodes.get(item.parentId)!;
        parent.children.push(node);
      } else {
        roots.push(node);
      }
    }

    const assignLevels = (nodes: MenuTreeNode[], level: number) => {
      for (const n of nodes) {
        n.level = level;
        if (n.children.length > 0) {
          assignLevels(n.children, level + 1);
        }
      }
    };
    assignLevels(roots, 1);

    return roots;
  }
}

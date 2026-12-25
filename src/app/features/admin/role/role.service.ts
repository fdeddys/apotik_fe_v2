import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse, UserMenuItem } from '../../../core/api/api.models';
import { Role, RoleMenuDto } from './role.model';

@Injectable({ providedIn: 'root' })
export class RoleService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/`;

  filter(name: string, page: number, count: number): Observable<PagedResponse<Role>> {
    return this.http.post<PagedResponse<Role>>(
      `${this.apiBase}role/filter/page/${page}/count/${count}`,
      { name: name ?? '' }
    );
  }

  create(role: Partial<Role>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.apiBase}role`, role);
  }

  update(role: Partial<Role>): Observable<ApiResponse> {
    return this.http.put<ApiResponse>(`${this.apiBase}role`, role);
  }

  getAllActiveMenus(): Observable<UserMenuItem[]> {
    return this.http.get<UserMenuItem[]>(`${this.apiBase}menu/list-all-active-menu`);
  }

  getMenusByRole(roleId: number): Observable<RoleMenuDto[]> {
    return this.http.get<RoleMenuDto[]>(`${this.apiBase}menu/role/${roleId}`);
  }

  updateRoleMenuStatus(menuId: number, roleId: number, status: number): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.apiBase}menu/update-role`, {
      menuId,
      roleId,
      status,
    });
  }

  saveRoleMenus(roleId: number, menuIds: number[]): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.apiBase}menu/role/${roleId}`, menuIds);
  }
}

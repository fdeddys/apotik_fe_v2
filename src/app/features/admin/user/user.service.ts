import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { AppUser } from './user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/user`;

  filter(name: string, page: number, count: number): Observable<PagedResponse<AppUser>> {
    return this.http.post<PagedResponse<AppUser>>(
      `${this.apiBase}/filter/page/${page}/count/${count}`,
      { name: name ?? '' }
    );
  }

  save(user: Partial<AppUser>): Observable<ApiResponse<AppUser>> {
    return this.http.post<ApiResponse<AppUser>>(this.apiBase, user);
  }

  resetPassword(userId: number): Observable<ApiResponse<string>> {
    return this.http.post<ApiResponse<string>>(`${this.apiBase}/reset/${userId}`, {});
  }
}

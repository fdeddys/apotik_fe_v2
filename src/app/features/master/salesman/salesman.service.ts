import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Salesman } from '../master-basic.models';

@Injectable({ providedIn: 'root' })
export class SalesmanService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/salesman`;

  getAll(): Observable<ApiResponse<Salesman[]>> {
    return this.http.get<ApiResponse<Salesman[]>>(this.apiBase);
  }

  filter(
    code: string,
    name: string,
    description: string,
    page: number,
    count: number
  ): Observable<PagedResponse<Salesman>> {
    return this.http.post<PagedResponse<Salesman>>(
      `${this.apiBase}/page/${page}/count/${count}`,
      { code: code ?? '', name: name ?? '', description: description ?? '' }
    );
  }

  save(payload: Partial<Salesman>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiBase, payload);
  }
}

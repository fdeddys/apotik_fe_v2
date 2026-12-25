import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Warehouse } from '../master-basic.models';

@Injectable({ providedIn: 'root' })
export class WarehouseService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/warehouse`;

  getAll(): Observable<ApiResponse<Warehouse[]>> {
    return this.http.get<ApiResponse<Warehouse[]>>(this.apiBase);
  }

  getWarehouseIn(): Observable<ApiResponse<Warehouse[]>> {
    return this.http.get<ApiResponse<Warehouse[]>>(`${this.apiBase}/in`);
  }

  getWarehouseOut(): Observable<ApiResponse<Warehouse[]>> {
    return this.http.get<ApiResponse<Warehouse[]>>(`${this.apiBase}/out`);
  }

  filter(name: string, page: number, count: number): Observable<PagedResponse<Warehouse>> {
    return this.http.post<PagedResponse<Warehouse>>(
      `${this.apiBase}/page/${page}/count/${count}`,
      { code: '', name: name ?? '' }
    );
  }

  save(payload: Partial<Warehouse>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiBase, payload);
  }
}

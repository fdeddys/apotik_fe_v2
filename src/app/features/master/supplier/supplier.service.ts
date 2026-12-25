import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Supplier } from '../master-partner.models';

@Injectable({ providedIn: 'root' })
export class SupplierService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/supplier`;

  filter(name: string, page: number, count: number): Observable<PagedResponse<Supplier>> {
    return this.http.post<PagedResponse<Supplier>>(
      `${this.apiBase}/page/${page}/count/${count}`,
      { code: '', name: name ?? '' }
    );
  }

  findById(id: number): Observable<ApiResponse<Supplier>> {
    return this.http.get<ApiResponse<Supplier>>(`${this.apiBase}/id/${id}`);
  }

  save(payload: Partial<Supplier>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiBase, payload);
  }
}

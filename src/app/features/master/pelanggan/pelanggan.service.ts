import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Pelanggan } from '../master-partner.models';

@Injectable({ providedIn: 'root' })
export class PelangganService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/pelanggan`;

  filter(name: string, page: number, count: number): Observable<PagedResponse<Pelanggan>> {
    return this.http.post<PagedResponse<Pelanggan>>(
      `${this.apiBase}/page/${page}/count/${count}`,
      { name: name ?? '' }
    );
  }

  save(payload: Partial<Pelanggan>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiBase, payload);
  }

  delete(id: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.apiBase}/${id}`);
  }
}

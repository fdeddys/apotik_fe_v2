import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Brand } from '../master-basic.models';

@Injectable({ providedIn: 'root' })
export class BrandService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/brand`;

  filter(code: string, name: string, page: number, count: number): Observable<PagedResponse<Brand>> {
    return this.http.post<PagedResponse<Brand>>(
      `${this.apiBase}/page/${page}/count/${count}`,
      { code: code ?? '', name: name ?? '', description: '' }
    );
  }

  save(payload: Partial<Brand>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiBase, payload);
  }
}

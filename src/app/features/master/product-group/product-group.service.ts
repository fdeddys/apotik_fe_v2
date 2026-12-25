import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { ProductGroup } from '../master-basic.models';

@Injectable({ providedIn: 'root' })
export class ProductGroupService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/product-group`;

  filter(name: string, page: number, count: number): Observable<PagedResponse<ProductGroup>> {
    return this.http.post<PagedResponse<ProductGroup>>(
      `${this.apiBase}/page/${page}/count/${count}`,
      { code: '', name: name ?? '', description: '' }
    );
  }

  save(payload: Partial<ProductGroup>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiBase, payload);
  }
}

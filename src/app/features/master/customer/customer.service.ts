import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Customer } from '../master-partner.models';

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/customer`;

  filter(name: string, page: number, count: number): Observable<PagedResponse<Customer>> {
    return this.http.post<PagedResponse<Customer>>(
      `${this.apiBase}/page/${page}/count/${count}`,
      { code: '', name: name ?? '' }
    );
  }

  save(payload: Partial<Customer>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiBase, payload);
  }
}

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Lookup, LookupFilter, LookupGroup } from './lookup.model';

@Injectable({ providedIn: 'root' })
export class LookupService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/`;

  filter(req: LookupFilter, page: number, count: number): Observable<PagedResponse<Lookup>> {
    return this.http.post<PagedResponse<Lookup>>(
      `${this.apiBase}lookup/page/${page}/count/${count}`,
      {
        code: req.code ?? '',
        name: req.name ?? '',
      }
    );
  }

  save(payload: Partial<Lookup>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.apiBase}lookup`, payload);
  }

  /** Used across Master Data & Transactions (e.g. 'UOM', 'bank', 'Payment type') */
  findByGroupName(groupName: string): Observable<ApiResponse<Lookup[]>> {
    return this.http.get<ApiResponse<Lookup[]>>(
      `${this.apiBase}lookup/name/${encodeURIComponent(groupName)}`
    );
  }

  getAllGroups(): Observable<ApiResponse<LookupGroup[]>> {
    return this.http.get<ApiResponse<LookupGroup[]>>(`${this.apiBase}lookup-group`);
  }
}

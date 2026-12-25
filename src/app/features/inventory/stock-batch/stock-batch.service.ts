import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PagedResponse } from '../../../core/api/api.models';
import { ReceiveDetail } from '../../purchasing/receiving/receiving.model';

export interface BatchExpiredFilter {
  productName: string;
  batch: string;
  expiredStart: string;
  expiredEnd: string;
}

@Injectable({ providedIn: 'root' })
export class StockBatchService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/receive-detail/search-batch-expired`;

  search(
    filter: BatchExpiredFilter,
    page: number,
    count: number
  ): Observable<PagedResponse<ReceiveDetail>> {
    return this.http.post<PagedResponse<ReceiveDetail>>(
      `${this.apiBase}/page/${page}/count/${count}`,
      filter
    );
  }
}

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type ReportEndpointKey = 'payment-cash' | 'payment-sales' | 'payment-supplier';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/report`;

  downloadExcel(
    endpoint: ReportEndpointKey,
    startDate: string,
    endDate: string
  ): Observable<Blob> {
    return this.http.post(
      `${this.apiBase}/${endpoint}`,
      { startDate, endDate },
      { responseType: 'blob' }
    );
  }
}

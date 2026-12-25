import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';

export interface DirectSalesPaymentRow {
  paymentStatus: number; // 0 Belum bayar, 10 Draft, 20 Lunas/Approved, 30 Rejected
  paymentNo?: string;
  salesOrderNo: string;
  orderDate?: string;
  soStatus: number; // 20 Approved, 40 Invoice, 50 Paid, 60 Payment Reject
  salesOrderGrandTotal: number;
  paymentId: number;
  salesOrderId: number;
}

export interface DirectSalesPaymentFilter {
  paymentNo: string;
  salesOrderNo: string;
  startDate: string;
  endDate: string;
  paymentStatus: number; // 0 All, 10 Draft, 20 Approved, 30 Rejected
}

@Injectable({ providedIn: 'root' })
export class DirectSalesPaymentService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiEndpoint}api/payment-direct`;

  filter(
    req: DirectSalesPaymentFilter,
    page: number,
    count: number
  ): Observable<PagedResponse<DirectSalesPaymentRow>> {
    return this.http.post<PagedResponse<DirectSalesPaymentRow>>(
      `${this.base}/page/${page}/count/${count}`,
      req
    );
  }

  approve(payload: DirectSalesPaymentRow): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.base}/approve`, payload);
  }

  reject(payload: DirectSalesPaymentRow): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.base}/reject`, payload);
  }
}

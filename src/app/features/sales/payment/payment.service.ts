import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Lookup } from '../../admin/lookup/lookup.model';
import { Customer } from '../../master/master-partner.models';
import { SalesOrder } from '../sales-order/sales-order.model';

export interface Payment {
  id: number;
  paymentNo?: string;
  paymentDate?: string;
  customerId: number;
  // Go dbmodels.Payment has no json tag on Customer field -> serialized as "Customer"
  Customer?: Customer | null;
  customer?: Customer | null;
  isCash: boolean;
  note?: string;
  totalOrder: number;
  totalReturn: number;
  totalPayment: number;
  status: number; // 10 New, 20 Approved, 30 Rejected
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface PaymentDetail {
  id: number;
  paymentId: number;
  paymentTypeId: number;
  paymentType?: Lookup | null;
  paymentReff?: string;
  total: number;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

export interface PaymentOrder {
  id: number;
  paymentId: number;
  salesOrderId: number;
  salesOrder?: SalesOrder | null;
  total: number;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

export interface PaymentReturn {
  id: number;
  paymentId: number;
  salesOrderReturnId: number;
  salesOrderReturn?: {
    id: number;
    returnNo?: string;
    returnDate?: string;
    total?: number;
    grandTotal?: number;
    customer?: Customer | null;
  } | null;
  total: number;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiEndpoint}api/payment`;
  private readonly detailBase = `${environment.apiEndpoint}api/payment-detail`;
  private readonly orderBase = `${environment.apiEndpoint}api/payment-order`;
  private readonly returnBase = `${environment.apiEndpoint}api/payment-return`;

  filter(
    req: { paymentNo?: string; startDate?: string; endDate?: string; isCash?: boolean },
    page: number,
    count: number
  ): Observable<PagedResponse<Payment>> {
    return this.http.post<PagedResponse<Payment>>(
      `${this.base}/page/${page}/count/${count}`,
      req
    );
  }

  findById(id: number): Observable<Payment> {
    return this.http.get<Payment>(`${this.base}/${id}`);
  }

  findBySalesOrderId(salesOrderId: number): Observable<Payment> {
    return this.http.post<Payment>(`${this.base}/salesOrderId/${salesOrderId}`, {});
  }

  saveHeader(payload: Partial<Payment>): Observable<Payment> {
    return this.http.post<Payment>(this.base, payload);
  }

  approve(payload: Partial<Payment>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.base}/approve`, payload);
  }

  printPdf(id: number): Observable<Blob> {
    return this.http.post(`${this.base}/print/${id}`, {}, { responseType: 'blob' });
  }

  // Payment Details (payment methods)
  getDetails(paymentId: number): Observable<PagedResponse<PaymentDetail>> {
    return this.http.post<PagedResponse<PaymentDetail>>(`${this.detailBase}/all`, { paymentId });
  }

  addDetail(payload: Partial<PaymentDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  deleteDetail(id: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${id}`);
  }

  // Payment Orders (allocated sales orders)
  getOrders(paymentId: number): Observable<PagedResponse<PaymentOrder>> {
    return this.http.post<PagedResponse<PaymentOrder>>(`${this.orderBase}/all`, { paymentId });
  }

  addOrder(payload: Partial<PaymentOrder>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.orderBase, payload);
  }

  deleteOrder(id: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.orderBase}/${id}`);
  }

  // Payment Returns (allocated sales returns)
  getReturns(paymentId: number): Observable<PagedResponse<PaymentReturn>> {
    return this.http.post<PagedResponse<PaymentReturn>>(`${this.returnBase}/all`, { paymentId });
  }

  addReturn(payload: Partial<PaymentReturn>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.returnBase, payload);
  }

  deleteReturn(id: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.returnBase}/${id}`);
  }
}

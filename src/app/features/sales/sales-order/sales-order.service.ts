import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { SalesOrder, SalesOrderDetail } from './sales-order.model';

export interface SalesOrderFilter {
  orderNumber?: string;
  pelangganName?: string;
  startDate?: string;
  endDate?: string;
  internalStatus?: string; // '-1' | '10' | '20' | '30' | '40' | '50'
  isCash?: boolean;
  customerId?: number;
}

@Injectable({ providedIn: 'root' })
export class SalesOrderService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiEndpoint}api/sales-order`;
  private readonly detailBase = `${environment.apiEndpoint}api/sales-order-detail`;

  filter(
    req: SalesOrderFilter,
    page: number,
    count: number
  ): Observable<PagedResponse<SalesOrder>> {
    return this.http.post<PagedResponse<SalesOrder>>(
      `${this.base}/page/${page}/count/${count}`,
      req
    );
  }

  filterForPayment(
    customerId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<SalesOrder>> {
    return this.http.post<PagedResponse<SalesOrder>>(
      `${this.base}/payment/page/${page}/count/${count}`,
      { customerId }
    );
  }

  findById(id: number): Observable<SalesOrder> {
    return this.http.get<SalesOrder>(`${this.base}/${id}`);
  }

  getTotal(id: number): Observable<number> {
    return this.http.get<number>(`${this.base}/${id}/total`);
  }

  saveHeader(payload: Partial<SalesOrder>): Observable<SalesOrder> {
    return this.http.post<SalesOrder>(this.base, payload);
  }

  approve(payload: Partial<SalesOrder>): Observable<SalesOrder> {
    return this.http.post<SalesOrder>(`${this.base}/approve`, payload);
  }

  reject(payload: Partial<SalesOrder>): Observable<SalesOrder> {
    return this.http.post<SalesOrder>(`${this.base}/reject`, payload);
  }

  printSo(id: number): Observable<Blob> {
    return this.http.post(`${this.base}/print/so/${id}`, {}, { responseType: 'blob' });
  }

  printInvoice(id: number): Observable<Blob> {
    return this.http.post(`${this.base}/print/invoice/${id}`, {}, { responseType: 'blob' });
  }

  getDetails(
    orderId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<SalesOrderDetail>> {
    return this.http.post<PagedResponse<SalesOrderDetail>>(
      `${this.detailBase}/page/${page}/count/${count}`,
      { orderId }
    );
  }

  addDetail(payload: Partial<SalesOrderDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  updateQtyOrder(orderDetailId: number, qtyOrder: number): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.detailBase}/updateQtyOrder`, {
      orderDetailId,
      qtyOrder,
    });
  }

  deleteDetail(detailId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${detailId}`);
  }
}

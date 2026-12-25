import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import {
  LastPriceResponse,
  PurchaseOrder,
  PurchaseOrderDetail,
} from './purchase-order.model';

export interface PurchaseOrderFilter {
  purchaseOrderNumber?: string;
  supplierName?: string;
  supplierId?: number;
  status?: number;
  startDate?: string;
  endDate?: string;
  typePo?: string;
}

@Injectable({ providedIn: 'root' })
export class PurchaseOrderService {
  private readonly http = inject(HttpClient);
  private readonly poBase = `${environment.apiEndpoint}api/purchase-order`;
  private readonly detailBase = `${environment.apiEndpoint}api/purchase-order-detail`;

  filter(
    req: PurchaseOrderFilter,
    page: number,
    count: number
  ): Observable<PagedResponse<PurchaseOrder>> {
    return this.http.post<PagedResponse<PurchaseOrder>>(
      `${this.poBase}/page/${page}/count/${count}`,
      req
    );
  }

  findById(id: number): Observable<PurchaseOrder> {
    return this.http.get<PurchaseOrder>(`${this.poBase}/${id}`);
  }

  saveHeader(payload: Partial<PurchaseOrder>): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(this.poBase, payload);
  }

  approve(payload: Partial<PurchaseOrder>): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(`${this.poBase}/approve`, payload);
  }

  reject(poId: number): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.poBase}/reject/${poId}`, {});
  }

  cancelSubmit(poId: number): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.poBase}/cancel-submit/${poId}`, {});
  }

  printPdf(id: number): Observable<Blob> {
    return this.http.post(`${this.poBase}/print/${id}`, {}, { responseType: 'blob' });
  }

  getDetails(
    purchaseOrderId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<PurchaseOrderDetail>> {
    return this.http.post<PagedResponse<PurchaseOrderDetail>>(
      `${this.detailBase}/page/${page}/count/${count}`,
      { purchaseOrderId }
    );
  }

  addDetail(payload: Partial<PurchaseOrderDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  updateDetail(payload: Partial<PurchaseOrderDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.detailBase}/updateDetail`, payload);
  }

  deleteDetail(detailId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${detailId}`);
  }

  getLastPrice(productId: number): Observable<LastPriceResponse> {
    return this.http.get<LastPriceResponse>(`${this.detailBase}/last-price/${productId}`);
  }
}

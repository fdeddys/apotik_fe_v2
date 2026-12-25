import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Lookup } from '../../admin/lookup/lookup.model';
import { Salesman, Warehouse } from '../../master/master-basic.models';
import { Customer } from '../../master/master-partner.models';
import { Product } from '../../master/product/product.model';

export interface ReturnSalesOrder {
  id: number;
  returnNo?: string;
  returnDate?: string;
  customerId: number;
  customer?: Customer | null;
  warehouseId: number;
  warehouse?: Warehouse | null;
  salesmanId?: number;
  salesman?: Salesman | null;
  reasonId?: number;
  reason?: Lookup | null;
  invoiceNo?: string;
  note?: string;
  total: number;
  disc?: number;
  tax: number;
  grandTotal: number;
  status: number; // 10 New, 20 Approved, 30 Rejected
  isPaid?: boolean;
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface ReturnSalesOrderDetail {
  id: number;
  returnSalesOrderId: number;
  productId: number;
  product?: Product | null;
  qty: number;
  price: number;
  disc1: number;
  disc2: number;
  uomId: number;
  uom?: Lookup | null;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

@Injectable({ providedIn: 'root' })
export class SalesOrderReturnService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiEndpoint}api/return-sales-order`;
  private readonly detailBase = `${environment.apiEndpoint}api/return-sales-order-detail`;

  filter(
    req: { orderReturnNo?: string; startDate?: string; endDate?: string },
    page: number,
    count: number
  ): Observable<PagedResponse<ReturnSalesOrder>> {
    return this.http.post<PagedResponse<ReturnSalesOrder>>(
      `${this.base}/page/${page}/count/${count}`,
      req
    );
  }

  filterForPayment(
    customerId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<ReturnSalesOrder>> {
    return this.http.post<PagedResponse<ReturnSalesOrder>>(
      `${this.base}/payment/page/${page}/count/${count}`,
      { customerId }
    );
  }

  findById(id: number): Observable<ReturnSalesOrder> {
    return this.http.get<ReturnSalesOrder>(`${this.base}/${id}`);
  }

  saveHeader(payload: Partial<ReturnSalesOrder>): Observable<ReturnSalesOrder> {
    return this.http.post<ReturnSalesOrder>(this.base, payload);
  }

  approve(payload: Partial<ReturnSalesOrder>): Observable<ReturnSalesOrder> {
    return this.http.post<ReturnSalesOrder>(`${this.base}/approve`, payload);
  }

  reject(payload: Partial<ReturnSalesOrder>): Observable<ReturnSalesOrder> {
    return this.http.post<ReturnSalesOrder>(`${this.base}/reject`, payload);
  }

  printPdf(id: number): Observable<Blob> {
    return this.http.post(`${this.base}/print/${id}`, {}, { responseType: 'blob' });
  }

  getDetails(
    orderReturnId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<ReturnSalesOrderDetail>> {
    return this.http.post<PagedResponse<ReturnSalesOrderDetail>>(
      `${this.detailBase}/page/${page}/count/${count}`,
      { orderReturnId }
    );
  }

  addDetail(payload: Partial<ReturnSalesOrderDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  updateQty(orderReturnDetailId: number, qtyReturn: number): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.detailBase}/updateQty`, {
      orderReturnDetailId,
      QtyReturn: qtyReturn,
    });
  }

  deleteDetail(detailId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${detailId}`);
  }
}

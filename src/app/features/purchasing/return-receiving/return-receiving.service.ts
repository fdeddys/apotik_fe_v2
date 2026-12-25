import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Lookup } from '../../admin/lookup/lookup.model';
import { Warehouse } from '../../master/master-basic.models';
import { Supplier } from '../../master/master-partner.models';
import { Product } from '../../master/product/product.model';

export interface ReturnReceive {
  id: number;
  returnNo?: string;
  returnDate?: string;
  supplierId: number;
  supplier?: Supplier | null;
  warehouseId: number;
  warehouse?: Warehouse | null;
  note?: string;
  tax: number;
  total: number;
  grandTotal: number;
  status: number;
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface ReturnReceiveDetail {
  id: number;
  returnReceiveId: number;
  productId: number;
  product?: Product | null;
  qty: number;
  price: number;
  disc1: number;
  disc2: number;
  uomId: number;
  uom?: Lookup | null;
}

@Injectable({ providedIn: 'root' })
export class ReturnReceivingService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiEndpoint}api/return-receive`;
  private readonly detailBase = `${environment.apiEndpoint}api/return-receive-detail`;
  private readonly receiveDetailBase = `${environment.apiEndpoint}api/receive-detail`;

  filter(
    req: { returnNo?: string; name?: string; startDate?: string; endDate?: string; status?: number },
    page: number,
    count: number
  ): Observable<PagedResponse<ReturnReceive>> {
    return this.http.post<PagedResponse<ReturnReceive>>(
      `${this.base}/page/${page}/count/${count}`,
      req
    );
  }

  findById(id: number): Observable<ReturnReceive> {
    return this.http.get<ReturnReceive>(`${this.base}/${id}`);
  }

  saveHeader(payload: Partial<ReturnReceive>): Observable<ReturnReceive> {
    return this.http.post<ReturnReceive>(this.base, payload);
  }

  approve(payload: Partial<ReturnReceive>): Observable<ReturnReceive> {
    return this.http.post<ReturnReceive>(`${this.base}/approve`, payload);
  }

  reject(payload: Partial<ReturnReceive>): Observable<ReturnReceive> {
    return this.http.post<ReturnReceive>(`${this.base}/reject`, payload);
  }

  printPdf(id: number): Observable<Blob> {
    return this.http.post(`${this.base}/print/${id}`, {}, { responseType: 'blob' });
  }

  getDetails(
    returnId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<ReturnReceiveDetail>> {
    return this.http.post<PagedResponse<ReturnReceiveDetail>>(
      `${this.detailBase}/page/${page}/count/${count}`,
      { returnId }
    );
  }

  addDetail(payload: Partial<ReturnReceiveDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  deleteDetail(detailId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${detailId}`);
  }

  getLastReceivePrice(productId: number): Observable<{ price?: number }> {
    return this.http.get<{ price?: number }>(`${this.receiveDetailBase}/last-price/${productId}`);
  }
}

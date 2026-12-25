import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Lookup } from '../../admin/lookup/lookup.model';
import { Warehouse } from '../../master/master-basic.models';
import { Product } from '../../master/product/product.model';

export interface StockMutation {
  id: number;
  stockMutationNo?: string;
  mutationDate?: string;
  warehouseSourceId: number;
  warehouseSource?: Warehouse | null;
  warehouseDestId: number;
  warehouseDest?: Warehouse | null;
  note?: string;
  Total?: number;
  requestor?: string;
  approver?: string;
  status: number; // 10 New, 20 Approved, 30 Rejected
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface StockMutationDetail {
  id: number;
  mutationId: number;
  productId: number;
  product?: Product | null;
  qty: number;
  hpp: number;
  uomId: number;
  uom?: Lookup | null;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

export interface StockMutationFilter {
  stockMutationNumber: string;
  startDate: string;
  endDate: string;
  internalStatus: string; // '-1' | '10' | '20' | '30'
}

@Injectable({ providedIn: 'root' })
export class StockMutationService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiEndpoint}api/stock-mutation`;
  private readonly detailBase = `${environment.apiEndpoint}api/stock-mutation-detail`;

  filter(
    req: StockMutationFilter,
    page: number,
    count: number
  ): Observable<PagedResponse<StockMutation>> {
    return this.http.post<PagedResponse<StockMutation>>(
      `${this.base}/page/${page}/count/${count}`,
      req
    );
  }

  findById(id: number): Observable<StockMutation> {
    return this.http.get<StockMutation>(`${this.base}/${id}`);
  }

  saveHeader(payload: Partial<StockMutation>): Observable<StockMutation> {
    return this.http.post<StockMutation>(this.base, payload);
  }

  approve(payload: Partial<StockMutation>): Observable<StockMutation> {
    return this.http.post<StockMutation>(`${this.base}/approve`, payload);
  }

  reject(payload: Partial<StockMutation>): Observable<StockMutation> {
    return this.http.post<StockMutation>(`${this.base}/reject`, payload);
  }

  printPdf(id: number): Observable<Blob> {
    return this.http.post(`${this.base}/print/${id}`, {}, { responseType: 'blob' });
  }

  getDetails(
    stockMutationId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<StockMutationDetail>> {
    return this.http.post<PagedResponse<StockMutationDetail>>(
      `${this.detailBase}/page/${page}/count/${count}`,
      { stockMutationId }
    );
  }

  /** Works for both insert (id=0) and update (id>0) via GORM db.Save */
  saveDetail(payload: Partial<StockMutationDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  deleteDetail(detailId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${detailId}`);
  }
}

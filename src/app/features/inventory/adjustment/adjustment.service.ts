import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Lookup } from '../../admin/lookup/lookup.model';
import { Warehouse } from '../../master/master-basic.models';
import { Product } from '../../master/product/product.model';

export interface Adjustment {
  id: number;
  adjustmentNo?: string;
  adjustmentDate?: string;
  note?: string;
  total: number;
  status: number; // 0 New, 10 Outstanding, 20 Approved
  reasonId?: number;
  reason?: Lookup | null;
  warehouseId: number;
  warehouse?: Warehouse | null;
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface AdjustmentDetail {
  id: number;
  adjustmentId: number;
  productId: number;
  product?: Product | null;
  qty: number;
  hpp: number;
  uomId: number;
  uom?: Lookup | null;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

export interface AdjustmentFilter {
  adjustmentNumber: string;
  startDate: string;
  endDate: string;
  status: string; // '-1' | '10' | '20'
}

@Injectable({ providedIn: 'root' })
export class AdjustmentService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiEndpoint}api/adjustment`;
  private readonly detailBase = `${environment.apiEndpoint}api/adjustment-detail`;

  filter(
    req: AdjustmentFilter,
    page: number,
    count: number
  ): Observable<PagedResponse<Adjustment>> {
    return this.http.post<PagedResponse<Adjustment>>(
      `${this.base}/page/${page}/count/${count}`,
      req
    );
  }

  findById(id: number): Observable<Adjustment> {
    return this.http.get<Adjustment>(`${this.base}/${id}`);
  }

  saveHeader(payload: Partial<Adjustment>): Observable<Adjustment> {
    return this.http.post<Adjustment>(this.base, payload);
  }

  approve(payload: Partial<Adjustment>): Observable<Adjustment> {
    return this.http.post<Adjustment>(`${this.base}/approve`, payload);
  }

  printPdf(id: number): Observable<Blob> {
    return this.http.post(`${this.base}/print/${id}`, {}, { responseType: 'blob' });
  }

  getDetails(
    adjustmentId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<AdjustmentDetail>> {
    return this.http.post<PagedResponse<AdjustmentDetail>>(
      `${this.detailBase}/page/${page}/count/${count}`,
      { adjustmentId }
    );
  }

  addDetail(payload: Partial<AdjustmentDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  updateQty(id: number, qty: number, adjustmentId: number): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.detailBase}/updateqty`, {
      id,
      qty,
      adjustmentId,
    });
  }

  deleteDetail(detailId: number, adjustmentId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${detailId}/${adjustmentId}`);
  }
}

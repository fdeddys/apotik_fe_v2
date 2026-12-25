import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Lookup } from '../../admin/lookup/lookup.model';
import { Warehouse } from '../../master/master-basic.models';
import { Product } from '../../master/product/product.model';

export interface StockOpname {
  id: number;
  stockOpnameNo?: string;
  stockOpnameDate?: string;
  note?: string;
  Total?: number;
  status: number; // 10 Outstanding, 20 Approved
  warehouseId: number;
  warehouse?: Warehouse | null;
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface StockOpnameDetail {
  id: number;
  stockOpnameId: number;
  productId: number;
  product?: Product | null;
  qty: number;
  qtyOnSystem: number;
  hpp: number;
  uomId: number;
  uom?: Lookup | null;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

export interface StockOpnameFilter {
  stockOpnameNumber: string;
  startDate: string;
  endDate: string;
  internalStatus: string; // '-1' | '10' | '20'
}

@Injectable({ providedIn: 'root' })
export class StockOpnameService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiEndpoint}api/stock-opname`;
  private readonly detailBase = `${environment.apiEndpoint}api/stock-opname-detail`;

  filter(
    req: StockOpnameFilter,
    page: number,
    count: number
  ): Observable<PagedResponse<StockOpname>> {
    return this.http.post<PagedResponse<StockOpname>>(
      `${this.base}/page/${page}/count/${count}`,
      req
    );
  }

  findById(id: number): Observable<StockOpname> {
    return this.http.get<StockOpname>(`${this.base}/${id}`);
  }

  saveHeader(payload: Partial<StockOpname>): Observable<StockOpname> {
    return this.http.post<StockOpname>(this.base, payload);
  }

  approve(payload: Partial<StockOpname>): Observable<StockOpname> {
    return this.http.post<StockOpname>(`${this.base}/approve`, payload);
  }

  downloadTemplate(warehouseId: number): Observable<Blob> {
    return this.http.post(
      `${this.base}/download-template/${warehouseId}`,
      {},
      { responseType: 'blob' }
    );
  }

  uploadTemplate(stockOpnameId: number, file: File): Observable<ApiResponse> {
    const formData = new FormData();
    // Exact field name required by Go controller: c.Request.FormFile("data-stock-opname.csv")
    formData.append('data-stock-opname.csv', file, file.name);
    return this.http.post<ApiResponse>(`${this.base}/upload-template/${stockOpnameId}`, formData);
  }

  getDetails(
    stockOpnameId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<StockOpnameDetail>> {
    return this.http.post<PagedResponse<StockOpnameDetail>>(
      `${this.detailBase}/page/${page}/count/${count}`,
      { stockOpnameId }
    );
  }

  /** Works for both insert (id=0) and update (id>0) via GORM db.Save */
  saveDetail(payload: Partial<StockOpnameDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  deleteDetail(detailId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${detailId}`);
  }
}

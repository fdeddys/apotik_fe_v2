import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Product, TemplateProductRow } from './product.model';

export interface ProductFilterReq {
  code?: string;
  name?: string;
  description?: string;
  composition?: string;
  tipePo?: string;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/`;

  filter(
    req: ProductFilterReq,
    page: number,
    count: number,
    allStatus = false
  ): Observable<PagedResponse<Product>> {
    const segment = allStatus ? 'product/all-status' : 'product';
    return this.http.post<PagedResponse<Product>>(
      `${this.apiBase}${segment}/page/${page}/count/${count}`,
      {
        code: req.code ?? '',
        name: req.name ?? '',
        description: req.description ?? '',
        ...(req.composition !== undefined ? { composition: req.composition } : {}),
        ...(req.tipePo !== undefined ? { tipePo: req.tipePo } : {}),
      }
    );
  }

  /** Used by Sales Order autocomplete to include warehouse qtyOnHand */
  searchWithWarehouse(
    name: string,
    warehouseId: number,
    count: number
  ): Observable<PagedResponse<Product>> {
    return this.http.post<PagedResponse<Product>>(
      `${this.apiBase}product/search/page/1/count/${count}`,
      { name: name ?? '', warehouseId }
    );
  }

  findById(id: number): Observable<ApiResponse<Product[]>> {
    return this.http.get<ApiResponse<Product[]>>(`${this.apiBase}product/id/${id}`);
  }

  save(payload: Partial<Product>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.apiBase}product`, payload);
  }

  exportMasterProduct(): Observable<Blob> {
    return this.http.get(`${this.apiBase}report/master-barang`, {
      responseType: 'blob',
    });
  }

  // Bulk CSV Template Staging APIs
  getTemplate(): Observable<ApiResponse<TemplateProductRow[]>> {
    return this.http.get<ApiResponse<TemplateProductRow[]>>(`${this.apiBase}product/template`);
  }

  clearTemplate(): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.apiBase}product/clear-template`, {});
  }

  uploadCsv(file: File): Observable<ApiResponse<TemplateProductRow[]>> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<ApiResponse<TemplateProductRow[]>>(
      `${this.apiBase}product/upload`,
      formData
    );
  }

  processUpdate(): Observable<ApiResponse> {
    return this.http.get<ApiResponse>(`${this.apiBase}product/process-update`);
  }

  /** Authoritative sell price computation handling both byPrice (0) and byPercent (1) */
  static computeEffectiveSellPrice(product: Pick<Product, 'hpp' | 'sellPrice' | 'sellPriceType'>): number {
    const hpp = Number(product.hpp) || 0;
    const sp = Number(product.sellPrice) || 0;
    if (Number(product.sellPriceType) === 0) {
      return Math.round(sp);
    }
    return Math.round(hpp + (hpp * sp) / 100);
  }
}

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PagedResponse } from '../../../core/api/api.models';
import { Warehouse } from '../../master/master-basic.models';

export interface StockItem {
  id: number;
  productId: number;
  warehouseId: number;
  warehouse?: Warehouse | null;
  qty: number;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

@Injectable({ providedIn: 'root' })
export class StockService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/stock`;

  getByProductId(
    productId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<StockItem>> {
    return this.http.get<PagedResponse<StockItem>>(
      `${this.apiBase}/${productId}/page/${page}/count/${count}`
    );
  }
}

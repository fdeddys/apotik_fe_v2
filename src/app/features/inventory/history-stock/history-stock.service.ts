import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PagedResponse } from '../../../core/api/api.models';

export interface HistoryStock {
  id: number;
  warehouseId: number;
  code: string;
  name: string;
  debet: number;
  kredit: number;
  saldo: number;
  transDate?: string;
  description?: string;
  reffNo?: string;
  price: number;
  hpp: number;
  disc1: number;
  disc2: number;
  total: number;
  satuan?: string;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

export interface HistoryStockFilter {
  startDate: string;
  endDate: string;
  productCode: string;
  warehouseId: number;
}

@Injectable({ providedIn: 'root' })
export class HistoryStockService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/history-stock`;

  filter(
    req: HistoryStockFilter,
    page: number,
    count: number
  ): Observable<PagedResponse<HistoryStock>> {
    return this.http.post<PagedResponse<HistoryStock>>(
      `${this.apiBase}/page/${page}/count/${count}`,
      req
    );
  }
}

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface SupplierHeader {
  id: number;
  name: string;
}

export interface PriceDetail {
  netPrice: number;
  price: number;
  disc1: number;
  disc2: number;
  tax: number;
  receiveDate: string;
  receiveNo: string;
}

export interface ProductMatrixRow {
  productId: number;
  productCode: string;
  productName: string;
  uomName: string;
  prices: Record<number, PriceDetail>;
}

export interface PurchasePriceMatrixResponse {
  suppliers: SupplierHeader[];
  products: ProductMatrixRow[];
  totalRow: number;
  page: number;
  count: number;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class PurchasePriceHistoryService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/receive-detail/purchase-price-history`;

  getMatrix(
    productName: string,
    page: number,
    count: number
  ): Observable<PurchasePriceMatrixResponse> {
    return this.http.post<PurchasePriceMatrixResponse>(
      `${this.apiBase}/page/${page}/count/${count}`,
      { productName: productName ?? '' }
    );
  }
}

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Lookup } from '../../admin/lookup/lookup.model';
import { Supplier } from '../../master/master-partner.models';
import { Receive } from '../receiving/receiving.model';

export interface PaymentSupplier {
  id: number;
  paymentNo?: string;
  paymentDate?: string;
  supplierId: number;
  supplier?: Supplier | null;
  paymentTypeId: number;
  paymentType?: Lookup | null;
  paymentReff?: string;
  note?: string;
  total: number;
  status: number;
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface PaymentSupplierDetail {
  id: number;
  paymentSupplierId: number;
  receiveId: number;
  receive?: Receive | null;
  total: number;
}

@Injectable({ providedIn: 'root' })
export class PaymentSupplierService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiEndpoint}api/payment-supplier`;
  private readonly detailBase = `${environment.apiEndpoint}api/payment-supplier-detail`;

  filter(
    req: {
      paymentNo?: string;
      salesOrderNo?: string;
      startDate?: string;
      endDate?: string;
      paymentStatus?: number;
    },
    page: number,
    count: number
  ): Observable<PagedResponse<PaymentSupplier>> {
    return this.http.post<PagedResponse<PaymentSupplier>>(
      `${this.base}/page/${page}/count/${count}`,
      req
    );
  }

  findById(id: number): Observable<PaymentSupplier> {
    return this.http.get<PaymentSupplier>(`${this.base}/${id}`);
  }

  saveHeader(payload: Partial<PaymentSupplier>): Observable<PaymentSupplier> {
    return this.http.post<PaymentSupplier>(this.base, payload);
  }

  approve(payload: Partial<PaymentSupplier>): Observable<PaymentSupplier> {
    return this.http.post<PaymentSupplier>(`${this.base}/approve`, payload);
  }

  getDetails(
    paymentId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<PaymentSupplierDetail>> {
    return this.http.post<PagedResponse<PaymentSupplierDetail>>(
      `${this.detailBase}/page/${page}/count/${count}`,
      { paymentId }
    );
  }

  addDetail(payload: Partial<PaymentSupplierDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  deleteDetail(detailId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${detailId}`);
  }
}

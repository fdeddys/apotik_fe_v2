import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResponse } from '../../../core/api/api.models';
import { Receive, ReceiveDetail } from './receiving.model';

export interface ReceiveFilter {
  receiveNumber?: string;
  purchaseOrderNo?: string;
  supplierName?: string;
  supplierId?: number;
  status?: number;
  startDate?: string;
  endDate?: string;
}

@Injectable({ providedIn: 'root' })
export class ReceivingService {
  private readonly http = inject(HttpClient);
  private readonly receiveBase = `${environment.apiEndpoint}api/receive`;
  private readonly detailBase = `${environment.apiEndpoint}api/receive-detail`;

  filter(req: ReceiveFilter, page: number, count: number): Observable<PagedResponse<Receive>> {
    return this.http.post<PagedResponse<Receive>>(
      `${this.receiveBase}/page/${page}/count/${count}`,
      req
    );
  }

  findById(id: number): Observable<Receive> {
    return this.http.get<Receive>(`${this.receiveBase}/${id}`);
  }

  saveHeader(payload: Partial<Receive>): Observable<Receive> {
    return this.http.post<Receive>(this.receiveBase, payload);
  }

  saveByPo(payload: Partial<Receive>): Observable<Receive> {
    return this.http.post<Receive>(`${this.receiveBase}/byPO`, payload);
  }

  removePo(payload: Partial<Receive>, clearAllItems: boolean): Observable<Receive> {
    const endpoint = clearAllItems ? `${this.receiveBase}/remove-PO-all` : `${this.receiveBase}/remove-PO`;
    return this.http.post<Receive>(endpoint, payload);
  }

  approve(payload: Partial<Receive>): Observable<Receive> {
    return this.http.post<Receive>(`${this.receiveBase}/approve`, payload);
  }

  reject(payload: Partial<Receive>): Observable<Receive> {
    return this.http.post<Receive>(`${this.receiveBase}/reject`, payload);
  }

  printPdf(id: number): Observable<Blob> {
    return this.http.post(`${this.receiveBase}/print/${id}`, {}, { responseType: 'blob' });
  }

  exportExcel(req: ReceiveFilter): Observable<Blob> {
    return this.http.post(`${this.receiveBase}/export`, req, { responseType: 'blob' });
  }

  getDetails(
    receiveId: number,
    page: number,
    count: number
  ): Observable<PagedResponse<ReceiveDetail>> {
    return this.http.post<PagedResponse<ReceiveDetail>>(
      `${this.detailBase}/page/${page}/count/${count}`,
      { receiveId }
    );
  }

  addDetail(payload: Partial<ReceiveDetail>): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.detailBase, payload);
  }

  updateDetailsBulk(details: Partial<ReceiveDetail>[]): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.detailBase}/updateDetail`, details);
  }

  deleteDetail(detailId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.detailBase}/${detailId}`);
  }

  deleteMulti(detailIds: number[]): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.detailBase}/deleteMulti`, detailIds);
  }
}

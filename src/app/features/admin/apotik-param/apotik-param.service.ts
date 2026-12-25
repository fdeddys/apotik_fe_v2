import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, ParameterItem } from '../../../core/api/api.models';

@Injectable({ providedIn: 'root' })
export class ApotikParamService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/parameter`;

  getAll(): Observable<ParameterItem[]> {
    return this.http.get<ParameterItem[]>(`${this.apiBase}/all`);
  }

  getByName(name: string): Observable<ParameterItem> {
    return this.http.get<ParameterItem>(`${this.apiBase}/byname/${encodeURIComponent(name)}`);
  }

  update(param: ParameterItem): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(this.apiBase, param);
  }
}

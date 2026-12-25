import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { APP_DEFAULTS } from './app-branding.config';
import { ParameterItem, VersionInfo } from '../api/api.models';

const TAX_STORAGE_KEY = 'apotik_v2_tax';
const MAX_PRODUCT_STORAGE_KEY = 'apotik_v2_max_search_product';
const APOTEKER_STORAGE_KEY = 'apotik_v2_apoteker';
const SIA_STORAGE_KEY = 'apotik_v2_sia';
const SIPA_STORAGE_KEY = 'apotik_v2_sipa';

@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiEndpoint}api/`;

  readonly taxPercent = signal<number>(
    this.readStoredNumber(TAX_STORAGE_KEY, APP_DEFAULTS.defaultTaxPercent)
  );
  readonly maxSearchProduct = signal<number>(
    this.readStoredNumber(MAX_PRODUCT_STORAGE_KEY, APP_DEFAULTS.defaultMaxSearchProduct)
  );
  readonly apotekerName = signal<string>(this.readStoredString(APOTEKER_STORAGE_KEY, ''));
  readonly siaNumber = signal<string>(this.readStoredString(SIA_STORAGE_KEY, ''));
  readonly sipaNumber = signal<string>(this.readStoredString(SIPA_STORAGE_KEY, ''));
  readonly allParams = signal<ParameterItem[]>([]);
  readonly backendVersion = signal<string>('');
  readonly backendDate = signal<string>('');

  /** Loads all runtime parameters from backend and persists them across page reloads */
  loadRuntimeParams(): void {
    this.http
      .get<ParameterItem[]>(`${this.apiBase}parameter/all`)
      .pipe(catchError(() => of([])))
      .subscribe((rows) => {
        if (!Array.isArray(rows) || rows.length === 0) return;
        this.allParams.set(rows);
        for (const item of rows) {
          if (item?.name) {
            this.syncParam(item.name, item.value ?? '');
          }
        }
      });
  }

  /** Syncs a single parameter name/value into live signals and localStorage */
  syncParam(name: string, value: string): void {
    const key = (name ?? '').trim().toLowerCase();
    const val = String(value ?? '').trim();

    switch (key) {
      case 'tax':
        if (val !== '' && !isNaN(Number(val)) && Number(val) > 0) {
          this.setTaxPercent(Number(val));
        }
        break;
      case 'total_record_product':
        if (val !== '' && !isNaN(Number(val)) && Number(val) > 0) {
          this.setMaxSearchProduct(Number(val));
        }
        break;
      case 'apoteker':
        this.setApotekerName(val);
        break;
      case 'sia':
        this.setSiaNumber(val);
        break;
      case 'sipa':
        this.setSipaNumber(val);
        break;
    }
  }

  loadBackendVersion(): void {
    this.http
      .get<VersionInfo>(`${this.apiBase}version`)
      .pipe(catchError(() => of(null)))
      .subscribe((info) => {
        if (info?.version) {
          this.backendVersion.set(info.version);
          this.backendDate.set(info.date ?? '');
        }
      });
  }

  setTaxPercent(val: number): void {
    this.taxPercent.set(val);
    this.saveStoredValue(TAX_STORAGE_KEY, String(val));
  }

  setMaxSearchProduct(val: number): void {
    this.maxSearchProduct.set(val);
    this.saveStoredValue(MAX_PRODUCT_STORAGE_KEY, String(val));
  }

  setApotekerName(val: string): void {
    this.apotekerName.set(val);
    this.saveStoredValue(APOTEKER_STORAGE_KEY, val);
  }

  setSiaNumber(val: string): void {
    this.siaNumber.set(val);
    this.saveStoredValue(SIA_STORAGE_KEY, val);
  }

  setSipaNumber(val: string): void {
    this.sipaNumber.set(val);
    this.saveStoredValue(SIPA_STORAGE_KEY, val);
  }

  private readStoredNumber(key: string, fallback: number): number {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null && raw !== '' && !isNaN(Number(raw))) {
        return Number(raw);
      }
    } catch {
      // ignore storage errors
    }
    return fallback;
  }

  private readStoredString(key: string, fallback: string): string {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        return raw;
      }
    } catch {
      // ignore storage errors
    }
    return fallback;
  }

  private saveStoredValue(key: string, val: string): void {
    try {
      localStorage.setItem(key, val);
    } catch {
      // ignore storage errors
    }
  }
}

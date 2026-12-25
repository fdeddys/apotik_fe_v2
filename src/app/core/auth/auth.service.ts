import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { sha256 } from 'js-sha256';
import { environment } from '../../../environments/environment';
import { ApiResponse, JwtPayload, LoginResponse } from '../api/api.models';
import { AppConfigService } from '../config/app-config.service';

const TOKEN_STORAGE_KEY = 'apotik_v2_token';
const USER_STORAGE_KEY = 'apotik_v2_user';

export interface LoginResult {
  success: boolean;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly appConfig = inject(AppConfigService);

  private readonly authBase = `${environment.apiEndpoint}auth/`;

  readonly token = signal<string | null>(this.readStorage(TOKEN_STORAGE_KEY));
  readonly currentUser = signal<string>(this.readStorage(USER_STORAGE_KEY) ?? '');
  readonly isAuthenticated = computed(() => {
    const t = this.token();
    if (!t || t.split('.').length !== 3) return false;
    return true;
  });

  login(username: string, password: string): Observable<LoginResult> {
    const trimmedUser = username.trim();
    const hashedPassword = sha256(trimmedUser + password);

    return this.http
      .post<LoginResponse>(`${this.authBase}login`, {
        username: trimmedUser,
        password: hashedPassword,
      })
      .pipe(
        map((resp) => {
          const jwt = resp?.token?.trim() ?? '';
          if (!jwt) {
            return {
              success: false,
              message: resp?.err || resp?.errDesc || 'Username atau password salah.',
            };
          }

          const payload = this.decodeJwt(jwt);
          const resolvedUser = payload?.user || trimmedUser;

          this.token.set(jwt);
          this.currentUser.set(resolvedUser);
          this.writeStorage(TOKEN_STORAGE_KEY, jwt);
          this.writeStorage(USER_STORAGE_KEY, resolvedUser);

          // Fetch dynamic runtime parameters immediately upon login
          this.appConfig.loadRuntimeParams();
          this.appConfig.loadBackendVersion();

          return { success: true };
        })
      );
  }

  changePassword(oldPassword: string, newPassword: string): Observable<ApiResponse> {
    const username = this.currentUser();
    return this.http.post<ApiResponse>(`${this.authBase}update-password`, {
      username,
      oldPassword: sha256(username + oldPassword),
      newPassword: sha256(username + newPassword),
    });
  }

  logout(redirectToLogin = true): void {
    this.token.set(null);
    this.currentUser.set('');
    this.removeStorage(TOKEN_STORAGE_KEY);
    this.removeStorage(USER_STORAGE_KEY);
    if (redirectToLogin) {
      this.router.navigate(['/login']);
    }
  }

  getToken(): string | null {
    return this.token();
  }

  private decodeJwt(jwt: string): JwtPayload | null {
    try {
      const parts = jwt.split('.');
      if (parts.length !== 3) return null;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(base64)) as JwtPayload;
    } catch {
      return null;
    }
  }

  private readStorage(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore storage errors
    }
  }

  private removeStorage(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}

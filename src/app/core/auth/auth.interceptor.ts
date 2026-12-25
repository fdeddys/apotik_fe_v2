import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, finalize, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { LoadingService } from '../../shared/ui/loading-bar/loading.service';
import { ToastService } from '../../shared/ui/toast/toast.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const loadingService = inject(LoadingService);
  const toast = inject(ToastService);

  const isAuthEndpoint = req.url.includes('/auth/login');
  const token = authService.getToken();

  let clonedReq = req;
  if (!isAuthEndpoint && token) {
    clonedReq = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  loadingService.start();

  return next(clonedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !isAuthEndpoint) {
        toast.error('Sesi Berakhir (401)', 'Silakan login kembali untuk melanjutkan.');
        authService.logout(true);
      } else if (error.status === 0) {
        toast.error(
          'Server Tidak Terjangkau',
          'Pastikan backend apotik_be sedang berjalan dan dapat diakses.'
        );
      } else if (error.status >= 500) {
        toast.error('Kesalahan Server (500)', error.error?.errDesc || error.message);
      }
      return throwError(() => error);
    }),
    finalize(() => loadingService.stop())
  );
};

import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { MenuService } from '../menu/menu.service';
import { ToastService } from '../../shared/ui/toast/toast.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: state.url && state.url !== '/' ? { returnUrl: state.url } : undefined,
  });
};

export const authChildGuard: CanActivateChildFn = (_route, state) => {
  const authService = inject(AuthService);
  const menuService = inject(MenuService);
  const toast = inject(ToastService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/login'], {
      queryParams: state.url && state.url !== '/' ? { returnUrl: state.url } : undefined,
    });
  }

  const targetUrl = (state.url || '/main').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/main';
  if (targetUrl === '/main' || targetUrl === '/main/404') {
    return true;
  }

  // Enforce RBAC role permission based on /api/menu/list-user-menu
  return menuService.ensureLoaded().pipe(
    map((loaded) => {
      if (!loaded) {
        toast.warning('Gagal Memeriksa Akses', 'Tidak dapat memuat daftar hak akses role dari server.');
        return router.createUrlTree(['/main']);
      }

      if (menuService.hasAccess(targetUrl)) {
        return true;
      }

      toast.warning(
        'Akses Ditolak',
        'Role akun Anda tidak memiliki izin untuk membuka halaman tersebut.'
      );
      return router.createUrlTree(['/main']);
    })
  );
};

export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return router.createUrlTree(['/main']);
  }
  return true;
};

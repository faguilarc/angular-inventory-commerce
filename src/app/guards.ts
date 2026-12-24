import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Permission } from './data.service';

/** Exige sesión iniciada + el permiso declarado en route.data['permission']. */
export const permissionGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.currentUser()) return router.createUrlTree(['/login']);
  const needed = route.data['permission'] as Permission | undefined;
  if (needed && !auth.can(needed)) return router.createUrlTree(['/denegado']);
  return true;
};

/** Si ya hay sesión iniciada, no muestra el login. */
export const loggedInGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.currentUser() ? router.createUrlTree(['/dashboard']) : true;
};

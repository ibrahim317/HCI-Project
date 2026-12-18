import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import type { UserRole } from '../models/lms.models';
import { AuthService } from '../services/auth.service';

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return true;
  }

  const user = auth.user();
  return router.createUrlTree([user ? auth.getDashboardRoute(user.role) : '/']);
};

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const messageService = inject(MessageService);

  if (auth.isAuthenticated()) {
    return true;
  }

  messageService.add({
    severity: 'info',
    summary: 'Sign In Required',
    detail: 'Please sign in to access this workspace.',
    life: 3500,
  });
  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url },
  });
};

export function roleGuard(...allowedRoles: UserRole[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const messageService = inject(MessageService);

    if (!auth.isAuthenticated()) {
      messageService.add({
        severity: 'info',
        summary: 'Sign In Required',
        detail: 'Please sign in to access this workspace.',
        life: 3500,
      });
      return router.createUrlTree(['/login'], {
        queryParams: { returnUrl: state.url },
      });
    }

    const user = auth.user();
    if (user && allowedRoles.includes(user.role)) {
      return true;
    }

    messageService.add({
      severity: 'warn',
      summary: 'Access Restricted',
      detail: `Your ${user?.role ?? 'current'} account does not have permission to view that workspace.`,
      life: 4000,
    });
    return router.createUrlTree([user ? auth.getDashboardRoute(user.role) : '/']);
  };
}

import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const messageService = inject(MessageService);

  let outgoing = req;
  const token = auth.token();
  if (token && req.url.startsWith('/api/') && !req.headers.has('Authorization')) {
    outgoing = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  }

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !req.url.includes('/api/auth/login') &&
        !req.url.includes('/api/auth/register') &&
        auth.isAuthenticated()
      ) {
        auth.clearSession();
        messageService.add({
          severity: 'warn',
          summary: 'Session Expired',
          detail: 'Your session has expired or your account status changed. Please sign in again.',
          life: 4500,
        });
        void router.navigate(['/login'], {
          queryParams: { returnUrl: router.url || '/' },
        });
      }
      return throwError(() => error);
    }),
  );
};

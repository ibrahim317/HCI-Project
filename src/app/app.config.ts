import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { catchError, of } from 'rxjs';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { AuthService } from './core/services/auth.service';
import { routes } from './app.routes';

const primeLicense = (import.meta as { env?: Record<string, string | undefined> }).env?.[
  'VITE_PRIMEUI_LICENSE'
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    providePrimeNG({
      ripple: true,
      ...(primeLicense ? { license: primeLicense } : {}),
    }),
    MessageService,
    ConfirmationService,
    provideAppInitializer(() => {
      const auth = inject(AuthService);
      if (auth.token()) {
        auth
          .refreshMe()
          .pipe(catchError(() => of(null)))
          .subscribe();
      }
    }),
  ],
};

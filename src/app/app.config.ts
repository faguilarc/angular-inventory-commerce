import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { MatPaginatorIntl } from '@angular/material/paginator';

import { routes } from './app.routes';
import { spanishPaginatorIntl } from './paginator-intl';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Hash location: deep links (#/ventas) funcionan en cualquier hosting estático
    // (GitHub Pages) sin necesidad de rewrites de servidor.
    provideRouter(routes, withHashLocation()),
    // Paginador con etiquetas en español
    { provide: MatPaginatorIntl, useFactory: spanishPaginatorIntl },
    // PWA: service worker solo en producción (instalable en el celular)
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ]
};

import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Hash location: deep links (#/ventas) funcionan en cualquier hosting estático
    // (GitHub Pages) sin necesidad de rewrites de servidor.
    provideRouter(routes, withHashLocation())
  ]
};

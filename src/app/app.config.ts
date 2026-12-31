import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig } from '@angular/core';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor, httpErrorInterceptor, inflightGetInterceptor, versionSyncInterceptor } from './core/http/http-pipeline.interceptors';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideAnimations(),
    provideHttpClient(
      withInterceptors([
        httpErrorInterceptor,
        authInterceptor,
        versionSyncInterceptor,
        inflightGetInterceptor
      ])
    )
  ]
};

import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";
import { limpiarDatos, limpiarTexto } from "@/lib/privacidad";

/**
 * Elimina datos personales de los eventos de Sentry (beforeSend).
 * Se combina con sendDefaultPii: false (sin IP, cookies ni usuario).
 */
export function limpiarEventoSentry(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    if (event.request.headers) {
      const { "user-agent": ua, referer: _r, ...resto } = event.request.headers;
      event.request.headers = {
        ...(ua ? { "user-agent": ua } : {}),
        ...(limpiarDatos(resto) as Record<string, string>),
      };
      delete event.request.headers.cookie;
      delete event.request.headers.authorization;
    }
    if (event.request.url) event.request.url = limpiarTexto(event.request.url);
    delete event.request.query_string;
  }
  if (event.user) event.user = event.user.id ? { id: event.user.id } : {};
  if (event.message) event.message = limpiarTexto(event.message);
  if (event.extra) event.extra = limpiarDatos(event.extra) as Record<string, unknown>;
  if (event.contexts) event.contexts = limpiarDatos(event.contexts) as typeof event.contexts;
  event.exception?.values?.forEach((ex) => {
    if (ex.value) ex.value = limpiarTexto(ex.value);
  });
  event.breadcrumbs = event.breadcrumbs?.map(limpiarBreadcrumb);
  return event;
}

export function limpiarBreadcrumb(b: Breadcrumb): Breadcrumb {
  return {
    ...b,
    message: b.message ? limpiarTexto(b.message) : b.message,
    data: b.data ? (limpiarDatos(b.data) as Record<string, unknown>) : b.data,
  };
}

export const opcionesComunesSentry = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || undefined,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  sendDefaultPii: false,
  tracesSampleRate: 0.1,
  beforeSend: limpiarEventoSentry,
  beforeBreadcrumb: limpiarBreadcrumb,
};

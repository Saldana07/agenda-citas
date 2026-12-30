/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/turbopack/worker";
import { NetworkOnly, Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/**
 * Rutas que NUNCA se guardan en caché: el panel (datos siempre frescos), la
 * gestión de citas por token, autenticación y APIs.
 */
const SIN_CACHE = /^\/(panel|reserva|espera|login|auth|api|monitoring)(\/|$)/;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && SIN_CACHE.test(url.pathname),
      handler: new NetworkOnly(),
    },
    {
      // RSC/Server Actions y cualquier petición no-GET siempre a la red.
      matcher: ({ request }) => request.method !== "GET" || request.headers.has("RSC"),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

serwist.addEventListeners();

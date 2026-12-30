import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, generarNonce } from "@/lib/security/csp";

/**
 * Proxy (antes "middleware" en Next.js < 16):
 *  1. Genera un nonce por petición y la Content-Security-Policy estricta.
 *  2. Refresca la sesión de Supabase (cookies) en cada navegación.
 *  3. Protege /panel/*: sin usuario válido redirige a /login.
 *
 * La validación de la sesión usa getClaims(), que verifica la firma del JWT;
 * nunca se confía solo en getSession().
 */
export async function proxy(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

  const nonce = generarNonce();
  const csp = buildCsp({ nonce, supabaseUrl, isDev: process.env.NODE_ENV === "development" });

  const siguiente = () => {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);
    return NextResponse.next({ request: { headers: requestHeaders } });
  };

  let response = siguiente();

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = siguiente();
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // IMPORTANTE: no poner código entre createServerClient y getClaims().
  const { data } = await supabase.auth.getClaims();
  const usuario = data?.claims ?? null;

  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/panel") && !usuario) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return conCsp(NextResponse.redirect(url), csp);
  }

  if (pathname === "/login" && usuario) {
    const url = request.nextUrl.clone();
    url.pathname = "/panel";
    url.search = "";
    return conCsp(NextResponse.redirect(url), csp);
  }

  // Las páginas con sesión o datos personales no se guardan en cachés compartidas.
  if (pathname.startsWith("/panel") || pathname.startsWith("/reserva") || pathname.startsWith("/espera")) {
    response.headers.set("Cache-Control", "private, no-store");
  }

  return conCsp(response, csp);
}

function conCsp(response: NextResponse, csp: string) {
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Todo excepto API, estáticos, túnel de Sentry, service worker e íconos.
      source:
        "/((?!api|_next/static|_next/image|monitoring|serwist|favicon.ico|icons/|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};

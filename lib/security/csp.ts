/**
 * Construye la Content-Security-Policy estricta con nonce por petición.
 * Función pura (probada en lib/security/csp.test.ts).
 */
export interface CspOptions {
  nonce: string;
  supabaseUrl: string;
  isDev: boolean;
}

const TURNSTILE = "https://challenges.cloudflare.com";

export function buildCsp({ nonce, supabaseUrl, isDev }: CspOptions): string {
  const supabase = new URL(supabaseUrl);
  const supabaseHttp = supabase.origin;
  const supabaseWs = `${supabase.protocol === "https:" ? "wss:" : "ws:"}//${supabase.host}`;

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // 'strict-dynamic': solo se ejecutan scripts con nonce y los que ellos carguen.
    // En desarrollo React necesita 'unsafe-eval' para sus herramientas de depuración.
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      TURNSTILE,
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    // Los componentes de UI usan atributos style (posicionamiento de popovers);
    // un nonce no cubre atributos style, por eso se permite 'unsafe-inline' SOLO en estilos.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "blob:", "data:", supabaseHttp],
    "font-src": ["'self'"],
    "connect-src": ["'self'", supabaseHttp, supabaseWs],
    "frame-src": [TURNSTILE],
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  const policy = Object.entries(directives)
    .map(([key, values]) => `${key} ${values.join(" ")}`)
    .join("; ");

  // En local Supabase corre por http; upgrade-insecure-requests lo rompería.
  return isDev ? policy : `${policy}; upgrade-insecure-requests`;
}

/** Nonce de 128 bits en base64. */
export function generarNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

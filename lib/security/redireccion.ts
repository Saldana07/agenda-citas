/**
 * Valida destinos de redirección (?next=) para evitar open redirects.
 * Solo se aceptan rutas relativas del mismo sitio.
 */
export function destinoSeguro(next: string | null | undefined, porDefecto = "/panel"): string {
  if (!next || typeof next !== "string") return porDefecto;
  if (next.length > 512) return porDefecto;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return porDefecto;
  // Caracteres de control o barras invertidas pueden reinterpretarse como otro host.
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return porDefecto;
  try {
    // También en su forma decodificada (%0d%0a, %5c, etc.).
    const decodificado = decodeURIComponent(next);
    if (/[\\\u0000-\u001f\u007f]/.test(decodificado) || decodificado.startsWith("//")) return porDefecto;
    const url = new URL(next, "https://ejemplo.invalid");
    if (url.origin !== "https://ejemplo.invalid") return porDefecto;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return porDefecto;
  }
}

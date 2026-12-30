export const SLUGS_RESERVADOS = new Set([
  "panel",
  "reserva",
  "espera",
  "api",
  "login",
  "auth",
  "privacidad",
  "terminos",
  "admin",
  "offline",
  "invitacion",
  "registro",
  "serwist",
  "onboarding",
  "monitoring",
]);

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Barbería El Señor" -> "barberia-el-senor" */
export function crearSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export function esSlugValido(slug: string): boolean {
  return slug.length >= 3 && slug.length <= 60 && SLUG_RE.test(slug) && !SLUGS_RESERVADOS.has(slug);
}

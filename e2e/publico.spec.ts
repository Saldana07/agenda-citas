import { expect, test } from "@playwright/test";

// Pruebas que no necesitan base de datos.

test("la portada carga con cabeceras de seguridad", async ({ page }) => {
  const violacionesCsp: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy/i.test(m.text())) violacionesCsp.push(m.text());
  });
  const respuesta = await page.goto("/");
  expect(respuesta?.status()).toBe(200);
  const h = respuesta!.headers();
  expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["permissions-policy"]).toBeTruthy();
  await expect(page.locator("html")).toHaveAttribute("lang", "es-CO");
  await page.waitForLoadState("networkidle");
  expect(violacionesCsp).toEqual([]);
});

test("la política de privacidad es accesible", async ({ page }) => {
  await page.goto("/privacidad");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/datos personales/i);
  await expect(page.getByText(/1581/).first()).toBeVisible();
});

test("el panel exige sesión", async ({ page }) => {
  await page.goto("/panel/agenda");
  await expect(page).toHaveURL(/\/login\?next=%2Fpanel%2Fagenda/);
});

test("el manifiesto PWA es válido", async ({ request }) => {
  const r = await request.get("/manifest.webmanifest");
  expect(r.ok()).toBeTruthy();
  const m = await r.json();
  expect(m.name).toBeTruthy();
  expect(m.icons.some((i: { sizes: string }) => i.sizes === "512x512")).toBeTruthy();
});

test("el cron rechaza peticiones sin secreto", async ({ request }) => {
  const r = await request.get("/api/cron/recordatorios");
  expect(r.status()).toBe(401);
});

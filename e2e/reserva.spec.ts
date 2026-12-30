import { expect, test, type Locator } from "@playwright/test";

/** Elige una opción como lo haría una persona: clic en su tarjeta (el <label> del radio nativo). */
async function elegir(radio: Locator) {
  await radio.locator("xpath=ancestor::label[1]").click();
  await expect(radio).toBeChecked();
}

// Requieren `supabase start` + `supabase db reset` (datos de supabase/seed.sql),
// claves de prueba de Turnstile y RATE_LIMIT_MEMORIA=1 (o Upstash).
test.skip(!!process.env.E2E_SIN_BD, "E2E_SIN_BD definido: se omiten pruebas con base de datos");

test("un cliente reserva sin cuenta y cancela con su enlace de gestión", async ({ page, isMobile }) => {
  await page.goto("/barberia-demo");
  await expect(page.getByText("Barbería Demo").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Elige tu servicio" })).toBeVisible();

  // Paso 1: servicio
  // Sin elegir, "Continuar" explica qué falta.
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Elige un servicio para continuar.")).toBeVisible();
  await elegir(page.getByRole("radio", { name: /Corte de cabello/ }));
  await page.getByRole("button", { name: "Continuar" }).click();
  // Paso 2: profesional
  await elegir(page.getByRole("radio", { name: /Cualquier profesional/ }));
  await page.getByRole("button", { name: "Continuar" }).click();

  // Paso 3: primer día con horarios desde pasado mañana (la política de cancelación es de 24 h)
  const dias = page.getByRole("group", { name: "Día" }).locator("input[type=radio]:enabled");
  const horas = page.getByRole("group", { name: "Hora" }).locator("input[name=hora]");
  let encontrado = false;
  for (let i = 2; i < 16 && !encontrado; i++) {
    await elegir(dias.nth(i));
    await expect(
      horas.first().or(page.getByText("No hay horarios disponibles este día. Prueba con otro.")),
    ).toBeAttached();
    encontrado = (await horas.count()) > 0;
  }
  expect(encontrado).toBeTruthy();
  // La página no debe desbordar horizontalmente (en móvil, el selector de días tiene scroll propio).
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(desborde).toBeLessThanOrEqual(0);
  // Escritorio y móvil corren a la vez: cada uno toma una hora distinta para no chocar.
  await elegir(isMobile ? horas.first() : horas.last());
  await page.getByRole("button", { name: "Continuar" }).click();

  // Paso 4: datos + consentimiento
  const telefono = `300${String(Date.now()).slice(-7)}`;
  await page.getByLabel("Nombre completo").fill("Cliente E2E");
  await page.getByLabel("Celular (WhatsApp)").fill(telefono);

  // Sin consentimiento no se puede reservar.
  await page.getByRole("button", { name: "Confirmar reserva" }).click();
  await expect(page.locator("#aceptaDatos-error")).toBeVisible();

  await page.getByLabel(/Autorizo el tratamiento/).check();
  // La clave de prueba de Turnstile resuelve sola; se espera a que entregue el token.
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/, { timeout: 15_000 });
  await page.getByRole("button", { name: "Confirmar reserva" }).click();
  await expect(page.getByText("¡Cita confirmada!")).toBeVisible({ timeout: 15_000 });

  // Gestión por token
  await page.getByRole("link", { name: "Ver o cambiar mi cita" }).click();
  await expect(page).toHaveURL(/\/reserva\/[A-Za-z0-9_-]{43}$/);
  await expect(page.getByText("Corte de cabello").first()).toBeVisible();

  // Cancelar: el token es de un solo uso.
  await page.getByRole("button", { name: "Cancelar cita" }).click();
  await page.getByRole("button", { name: "Sí, cancelar" }).click();
  await expect(page.getByText("Tu cita fue cancelada.")).toBeVisible();
  await page.reload();
  await expect(page.getByText(/ya no es válido/i).first()).toBeVisible();
});

test("un slug inexistente muestra 404", async ({ page }) => {
  const r = await page.goto("/no-existe-este-negocio");
  expect(r?.status()).toBe(404);
});

test("un token inválido no revela información", async ({ page }) => {
  await page.goto("/reserva/" + "A".repeat(43));
  await expect(page.getByText(/no es válido|no existe|expiró/i).first()).toBeVisible();
});

test("el dueño entra al panel y ve la agenda", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").first().fill("dueno@demo.test");
  await page.getByRole("textbox", { name: "Contraseña" }).fill("DemoAgenda2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/panel\/agenda/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: /Andrés Gómez/ })).toBeVisible();
});

test("las opciones se recorren con el teclado (radios nativos)", async ({ page, isMobile }) => {
  test.skip(isMobile, "Navegación con teclado físico");
  await page.goto("/barberia-demo");
  const servicios = page.getByRole("radiogroup", { name: "Servicios" }).getByRole("radio");
  await servicios.first().focus();
  await page.keyboard.press("Space");
  await expect(servicios.first()).toBeChecked();
  await page.keyboard.press("ArrowDown");
  await expect(servicios.nth(1)).toBeChecked();
  await expect(servicios.first()).not.toBeChecked();
});

test("el salón de belleza tiene su propia vista", async ({ page }) => {
  await page.goto("/salon-demo");
  await expect(page.locator("main.cliente")).toHaveAttribute("data-tipo", "salon_belleza");
  await expect(page.getByRole("heading", { name: "¿Qué te quieres hacer?" })).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Nuestros servicios" }).getByRole("radio")).toHaveCount(
    4,
  );

  await page.goto("/barberia-demo");
  await expect(page.locator("main.cliente")).toHaveAttribute("data-tipo", "barberia");
  await expect(page.getByRole("heading", { name: "Elige tu servicio" })).toBeVisible();
});

test("al crear un negocio se elige el tipo; los no disponibles están deshabilitados", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").first().fill("dueno@demo.test");
  await page.getByRole("textbox", { name: "Contraseña" }).fill("DemoAgenda2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/panel\/agenda/, { timeout: 15_000 });

  await page.goto("/panel/onboarding");
  const tipos = page.getByRole("group", { name: "¿Qué tipo de negocio tienes?" });
  await expect(tipos.getByRole("radio", { name: /Barbería/ })).toBeEnabled();
  await expect(tipos.getByRole("radio", { name: /Salón de belleza/ })).toBeEnabled();
  await expect(tipos.getByRole("radio", { name: /Spa/ })).toBeDisabled();
  await expect(tipos.getByText("Próximamente")).toHaveCount(3);

  // Sin elegir tipo no deja crear el negocio.
  await page.getByLabel("Nombre del negocio").fill("Prueba sin tipo");
  await page.getByRole("button", { name: "Crear negocio" }).click();
  await expect(page.getByText("Elige el tipo de negocio.")).toBeVisible();
});

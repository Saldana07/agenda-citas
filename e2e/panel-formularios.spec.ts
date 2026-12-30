import { expect, test } from "@playwright/test";

// Regresión: los campos opcionales vacíos no deben dar error al guardar
// (antes el formulario enviaba al servidor valores ya transformados a null).
test.skip(!!process.env.E2E_SIN_BD, "E2E_SIN_BD definido: se omiten pruebas con base de datos");

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(isMobile, "Crea datos: se corre una sola vez");
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").first().fill("dueno@demo.test");
  await page.getByRole("textbox", { name: "Contraseña" }).fill("DemoAgenda2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/panel\/agenda/, { timeout: 15_000 });
});

test("se crea un profesional sin presentación y sin cuenta vinculada", async ({ page }) => {
  await page.goto("/panel/profesionales");
  await page.getByRole("button", { name: "Nuevo profesional" }).click();
  const dialogo = page.getByRole("dialog", { name: "Nuevo profesional" });
  const nombre = `Prueba ${Date.now()}`;
  await dialogo.getByLabel("Nombre").fill(nombre);
  await dialogo.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Profesional guardado.")).toBeVisible();
  await expect(page).toHaveURL(/\/panel\/profesionales\/[0-9a-f-]{36}$/);
  await expect(page.getByText(/expected string/i)).toHaveCount(0);

  // Recién creado: avisa que aún no aparece en la página de reservas.
  await expect(page.getByText(`${nombre} todavía no aparece en tu página de reservas`)).toBeVisible();

  // Limpieza: no dejar datos de prueba.
  await page.getByRole("button", { name: "Eliminar profesional" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(page).toHaveURL(/\/panel\/profesionales$/);
});

test("se crea un cliente sin correo ni notas", async ({ page }) => {
  await page.goto("/panel/clientes");
  await page.getByRole("button", { name: "Nuevo cliente" }).click();
  const dialogo = page.getByRole("dialog", { name: "Nuevo cliente" });
  await dialogo.getByLabel("Nombre").fill("Cliente sin correo");
  await dialogo.getByLabel("Celular").fill(`311${String(Date.now()).slice(-7)}`);
  await dialogo.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Cliente guardado.")).toBeVisible();
  await expect(page.getByText(/expected string/i)).toHaveCount(0);

  // Limpieza: no dejar datos de prueba.
  await expect(page).toHaveURL(/\/panel\/clientes\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Eliminar datos del cliente" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar definitivamente" }).click();
  await expect(page).toHaveURL(/\/panel\/clientes$/);
});

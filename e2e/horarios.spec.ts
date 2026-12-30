import { expect, test, type Page } from "@playwright/test";
import { adminPruebas, ANDRES_ID } from "./apoyo/admin";

test.skip(!!process.env.E2E_SIN_BD, "E2E_SIN_BD definido: se omiten pruebas con base de datos");

/** Andrés no atiende los domingos en la semilla: es el día que usan estas pruebas. */
async function dejarComoEstaba() {
  const admin = adminPruebas();
  await admin.from("horarios_laborales").delete().eq("profesional_id", ANDRES_ID).eq("dia_semana", 0);
  await admin.from("profesionales").update({ intervalo_min: null }).eq("id", ANDRES_ID);
}
test.afterEach(async ({ isMobile }) => {
  if (!isMobile) await dejarComoEstaba();
});

async function abrirHorarios(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").first().fill("dueno@demo.test");
  await page.getByRole("textbox", { name: "Contraseña" }).fill("DemoAgenda2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/panel\/agenda/, { timeout: 15_000 });
  await page.getByRole("link", { name: "Horarios" }).click();
  await page.getByRole("link", { name: "Andrés Gómez" }).click();
  await expect(page.getByText("Semana de Andrés Gómez")).toBeVisible();
}

test("el dueño toca las horas que atiende y el cliente ve exactamente esas", async ({ page, isMobile }) => {
  test.skip(isMobile, "Modifica datos compartidos: se corre una sola vez");
  await abrirHorarios(page);

  // Con servicios de 20, 30 y 50 min se sugiere cada 30.
  await expect(page.getByLabel("Horas cada")).toHaveValue("30");
  await page.getByRole("group", { name: "Día de la semana" }).getByText("Dom").click();
  for (const hora of ["10:00", "10:30"]) {
    await page
      .locator("label", { has: page.getByRole("checkbox", { name: `Domingo ${hora} a. m.` }) })
      .click();
  }
  await expect(page.getByRole("radio", { name: "Domingo: 2 horas elegidas" })).toBeChecked();
  await page.getByRole("button", { name: "Guardar horario" }).click();
  await expect(page.getByText("Horario de Andrés Gómez guardado")).toBeVisible();

  // Al recargar siguen marcadas.
  await page.reload();
  await page.getByRole("group", { name: "Día de la semana" }).getByText("Dom").click();
  await expect(page.getByRole("checkbox", { name: "Domingo 10:30 a. m." })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Domingo 11:00 a. m." })).not.toBeChecked();

  // El cliente ve 10:00 y 10:30, no 10:15.
  const domingo = new Date(Date.now() - 5 * 3_600_000);
  domingo.setUTCDate(domingo.getUTCDate() + (7 - domingo.getUTCDay()));
  await page.goto("/barberia-demo");
  await page.locator("label", { hasText: "Corte de cabello" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator("label", { hasText: "Andrés Gómez" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page
    .getByRole("group", { name: "Día" })
    .locator(`input[value="${domingo.toISOString().slice(0, 10)}"]`)
    .locator("xpath=ancestor::label[1]")
    .click();
  await expect(page.getByRole("group", { name: "Hora" }).locator("label:has(input[name=hora])")).toHaveText([
    "10:00",
    "10:30",
  ]);
});

test("el dueño define la semana de un profesional y ve la vista previa", async ({ page, isMobile }) => {
  test.skip(isMobile, "Modifica datos compartidos: se corre una sola vez");
  await abrirHorarios(page);

  // La vista previa muestra horarios reales para el cliente.
  await expect(page.getByText(/El cliente verá \d+ horarios|Ese día el cliente no verá/)).toBeVisible({
    timeout: 15_000,
  });

  await page.locator("label", { hasText: "Escribir rangos" }).click();
  const domingo = page.getByRole("switch", { name: "Domingo" });
  await expect(domingo).not.toBeChecked();

  // Hora de cierre antes de la apertura: error y no deja guardar.
  await domingo.click();
  await page.getByLabel("Domingo: abre a las").fill("12:00");
  await page.getByLabel("Domingo: cierra a las").fill("10:00");
  await expect(page.getByText("La hora de cierre debe ser posterior a la de apertura.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar horario" })).toBeDisabled();

  // Corregir y guardar.
  await page.getByLabel("Domingo: abre a las").fill("10:00");
  await page.getByLabel("Domingo: cierra a las").fill("12:00");
  await page.getByRole("button", { name: "Guardar horario" }).click();
  await expect(page.getByText("Horario de Andrés Gómez guardado")).toBeVisible();

  await page.reload();
  await page.locator("label", { hasText: "Escribir rangos" }).click();
  await expect(page.getByRole("switch", { name: "Domingo" })).toBeChecked();
  await expect(page.getByLabel("Domingo: abre a las")).toHaveValue("10:00");
});

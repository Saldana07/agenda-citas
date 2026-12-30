import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { adminPruebas, ANDRES_ID, BARBA_ID, BARBERIA_ID } from "./apoyo/admin";

test.skip(!!process.env.E2E_SIN_BD, "E2E_SIN_BD definido: se omiten pruebas con base de datos");

const TZ = "America/Bogota";
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/** Fecha (YYYY-MM-DD, hora de Bogotá) a 15–20 días (dentro del calendario de 21 días) que caiga de lunes a viernes. */
function diaHabilLejano(): string {
  for (let i = 15; i <= 20; i++) {
    const d = new Date(Date.now() + i * 86_400_000);
    const local = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, dateStyle: "short" }).format(d);
    const dow = new Date(`${local}T12:00:00Z`).getUTCDay();
    if (dow >= 1 && dow <= 5) return local;
  }
  throw new Error("sin día hábil");
}
const enBogota = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00-05:00`).toISOString();

test("día lleno → lista de espera → cancelación → aviso por WhatsApp → el cliente toma el turno", async ({
  page,
  context,
  isMobile,
  request,
}) => {
  test.skip(isMobile, "Prepara datos compartidos: se corre una sola vez");
  test.setTimeout(90_000);
  const admin = adminPruebas();
  const fecha = diaHabilLejano();
  const sufijo = String(Date.now()).slice(-7);
  const telOcupa = `+57319${sufijo}`;
  const telEspera = `318${sufijo}`;
  const nombreEspera = `Espera E2E ${Date.now()}`;

  // Preparación: Andrés solo tiene libre 10:00–10:25 ese día (Barba = 20 min + 5 de limpieza)…
  const { data: bloqueos } = await admin
    .from("bloqueos")
    .insert([
      {
        negocio_id: BARBERIA_ID,
        profesional_id: ANDRES_ID,
        inicio: enBogota(fecha, "00:00"),
        fin: enBogota(fecha, "10:00"),
        motivo: "e2e",
      },
      {
        negocio_id: BARBERIA_ID,
        profesional_id: ANDRES_ID,
        inicio: enBogota(fecha, "10:25"),
        fin: enBogota(fecha, "23:59"),
        motivo: "e2e",
      },
    ])
    .select("id");
  // …y alguien ya reservó ese único turno: el día queda lleno.
  const { data: ocupa, error: errorOcupa } = await admin.rpc("crear_reserva_publica", {
    p_slug: "barberia-demo",
    p_servicio_id: BARBA_ID,
    p_profesional_id: ANDRES_ID,
    p_inicio: enBogota(fecha, "10:00"),
    p_nombre: "Ocupa E2E",
    p_telefono: telOcupa,
    p_email: null as unknown as string,
    p_notas: null as unknown as string,
    p_acepta_tratamiento_datos: true,
    p_token_hash: sha(randomBytes(16).toString("hex")),
  });
  expect(errorOcupa).toBeNull();
  const citaOcupaId = (ocupa as { cita_id: string }).cita_id;

  try {
    // 1. El cliente encuentra el día lleno y se une a la lista de espera (sin correo).
    await page.goto("/barberia-demo");
    await page.locator("label", { hasText: "Barba" }).first().click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.locator("label", { hasText: "Andrés Gómez" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await page
      .getByRole("group", { name: "Día" })
      .locator(`input[value="${fecha}"]`)
      .locator("xpath=ancestor::label[1]")
      .click();
    await expect(page.getByText("No hay horarios disponibles este día.").first()).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole("button", { name: "Avísame si se libera un turno" }).click();
    await page.locator("label", { hasText: "Mañana" }).last().click();
    await page.getByLabel("Nombre", { exact: true }).fill(nombreEspera);
    await page.getByLabel("Celular", { exact: true }).fill(telEspera);
    await page.locator("#espera-datos").check();
    await expect(page.locator('input[name="cf-turnstile-response"]').last()).toHaveValue(/.+/, {
      timeout: 15_000,
    });
    await page.getByRole("button", { name: "Unirme a la lista de espera" }).click();
    await expect(page.getByText("Estás en la lista de espera")).toBeVisible();

    // 2. Alguien cancela su cita y el sistema procesa el hueco (aquí, vía el cron).
    await admin.from("citas").update({ estado: "cancelada" }).eq("id", citaOcupaId);
    const cron = await request.get("/api/cron/recordatorios", {
      headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
    });
    expect(cron.ok()).toBeTruthy();

    // 3. El dueño ve que hay que avisar y lo hace por WhatsApp desde el panel.
    await page.goto("/login");
    await page.getByLabel("Correo electrónico").first().fill("dueno@demo.test");
    await page.getByRole("textbox", { name: "Contraseña" }).fill("DemoAgenda2026");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/panel\/agenda/, { timeout: 15_000 });
    await page.getByRole("link", { name: "Lista de espera" }).click();
    const fila = page.getByRole("listitem").filter({ hasText: nombreEspera });
    await expect(fila.getByText("Turno libre: avísale")).toBeVisible();

    await context.route(/https:\/\/(wa\.me|api\.whatsapp\.com)\/.*/, (r) => r.fulfill({ body: "ok" }));
    const [ventana] = await Promise.all([
      context.waitForEvent("page"),
      fila.getByRole("button", { name: "Avisar por WhatsApp" }).click(),
    ]);
    await ventana.waitForURL(/wa\.me/);
    const texto = new URL(ventana.url()).searchParams.get("text") ?? "";
    const enlace = texto.match(/https?:\/\/\S+\/espera\/[A-Za-z0-9_-]{43}/)?.[0];
    expect(enlace).toBeTruthy();
    await ventana.close();

    // 4. El cliente abre el enlace y toma el turno liberado.
    const ruta = new URL(enlace!).pathname;
    await page.goto(ruta);
    await expect(page.getByRole("heading", { name: "¡Se liberó un turno!" })).toBeVisible();
    await page.getByRole("group", { name: "Turnos libres" }).locator("label").first().click();
    await page.getByRole("button", { name: /Reservar a las/ }).click();
    await expect(page.getByText("¡El turno es tuyo!")).toBeVisible({ timeout: 15_000 });

    // 5. El panel lo cuenta como hueco recuperado y el enlace ya no sirve.
    await page.goto("/panel/lista-espera");
    await expect(page.getByText(nombreEspera)).toHaveCount(0);
    await page.goto(ruta);
    await expect(page.getByText("Este enlace ya no es válido")).toBeVisible();
  } finally {
    // Limpieza: bloqueos, citas y clientes de la prueba (la lista y sus tokens caen en cascada).
    await admin
      .from("bloqueos")
      .delete()
      .in(
        "id",
        (bloqueos ?? []).map((b) => b.id),
      );
    const { data: clientes } = await admin
      .from("clientes")
      .select("id")
      .eq("negocio_id", BARBERIA_ID)
      .in("telefono", [telOcupa, `+57${telEspera}`]);
    const ids = (clientes ?? []).map((c) => c.id);
    await admin.from("citas").delete().in("cliente_id", ids);
    await admin.from("citas").delete().eq("id", citaOcupaId);
    await admin.from("clientes").delete().in("id", ids);
  }
});

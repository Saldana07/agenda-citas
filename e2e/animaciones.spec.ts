import { expect, test, type Page } from "@playwright/test";

test.skip(!!process.env.E2E_SIN_BD, "E2E_SIN_BD definido: se omiten pruebas con base de datos");

/** Registra las animaciones CSS que arrancan y qué propiedades cambian. */
async function vigilar(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __anim: { nombre: string; props: string[] }[] };
    w.__anim = [];
    document.addEventListener(
      "animationstart",
      (ev) => {
        for (const a of (ev.target as Element).getAnimations()) {
          if (!(a instanceof CSSAnimation) || a.animationName !== ev.animationName) continue;
          const cuadros = (a.effect as KeyframeEffect).getKeyframes();
          const props = cuadros
            .flatMap((c) => Object.keys(c))
            .filter((k) => !["offset", "computedOffset", "easing", "composite"].includes(k));
          w.__anim.push({ nombre: ev.animationName, props: [...new Set(props)] });
        }
      },
      true,
    );
  });
}
const animaciones = (page: Page) =>
  page.evaluate(() => (window as unknown as { __anim: { nombre: string; props: string[] }[] }).__anim);

async function pasoDos(page: Page) {
  await page.locator("label", { hasText: "Corte de cabello" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "¿Con quién?" })).toBeFocused();
}

test("las animaciones no retrasan la carga y solo usan propiedades baratas", async ({ page }) => {
  await vigilar(page);
  await page.goto("/barberia-demo");
  await expect(page.getByRole("heading", { name: "Elige tu servicio" })).toBeVisible();
  expect(await animaciones(page)).toEqual([]);

  await pasoDos(page);
  await expect.poll(async () => (await animaciones(page)).length).toBeGreaterThan(0);
  for (const a of await animaciones(page)) {
    expect(
      a.props.filter((p) => !["transform", "opacity", "filter"].includes(p)),
      a.nombre,
    ).toEqual([]);
  }
  await expect(page.locator(".c-pasos")).toHaveAttribute("data-dir", "adelante");
  await page.getByRole("button", { name: "Servicio" }).click();
  await expect(page.locator(".c-pasos")).toHaveAttribute("data-dir", "atras");
});

test("con «reducir movimiento» solo queda el fundido", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await vigilar(page);
  await page.goto("/barberia-demo");
  await pasoDos(page);
  expect(await animaciones(page)).toEqual([]);
});

test("el logo se comparte entre la portada y la barra, salvo con «reducir movimiento»", async ({ page }) => {
  // Se anota qué grupos crea el navegador en cada transición.
  await page.addInitScript(() => {
    const w = window as unknown as { __grupos: string[] };
    w.__grupos = [];
    const original = document.startViewTransition.bind(document);
    document.startViewTransition = ((f: () => void) => {
      const t = original(f);
      void t.ready.then(() => {
        for (const a of document.getAnimations()) {
          const p = (a.effect as KeyframeEffect).pseudoElement;
          if (p?.startsWith("::view-transition-group")) w.__grupos.push(p);
        }
      });
      return t;
    }) as typeof document.startViewTransition;
  });
  const grupos = () => page.evaluate(() => (window as unknown as { __grupos: string[] }).__grupos);

  await page.goto("/barberia-demo");
  await pasoDos(page);
  await expect.poll(grupos).toContain("::view-transition-group(logo)");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await pasoDos(page);
  await page.waitForTimeout(400);
  expect(await grupos()).not.toContain("::view-transition-group(logo)");
});

test("la hora con foco de teclado se agranda y nada se desborda a 320 px", async ({ page, isMobile }) => {
  test.skip(isMobile, "Usa teclado físico");
  await page.setViewportSize({ width: 320, height: 800 }); // equivale a 1280 px con zoom de 400 %
  await page.goto("/barberia-demo");
  await pasoDos(page);
  await page.locator("label", { hasText: "Cualquier profesional" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "¿Cuándo?" })).toBeFocused();
  await page.keyboard.press("Tab"); // volver
  const dia = page.locator("label.c-lupa:has(input[name=dia]:checked)");
  await dia.locator("input").focus();
  await page.keyboard.press("ArrowRight");
  const enfocado = page.locator("label.c-lupa:has(input[name=dia]:focus-visible)");
  await expect
    .poll(() => enfocado.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a))
    .toBeGreaterThan(1.1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});

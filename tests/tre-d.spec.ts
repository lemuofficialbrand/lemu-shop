import { expect, test } from "./helpers";

const product = "/prodotti/refresh-sneaker-donna-chunky-bordeaux";

test("la scarpa si gira trascinandola e poi torna dritta", async ({ page }) => {
  await page.goto(product);
  const shoe = page.getByTestId("shoe-3d");
  await expect(shoe).toHaveAttribute("data-ready", "true");
  await expect(page.getByText("Trascina la scarpa per girarla")).toBeVisible();
  const angle = async () => Number(await shoe.getAttribute("data-angle"));
  const box = (await shoe.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await expect.poll(async () => Math.abs(await angle())).toBeLessThan(3);
  await page.mouse.down();
  await page.mouse.move(x + box.width * 0.35, y, { steps: 5 });
  await expect.poll(angle).toBeGreaterThan(25);
  await page.mouse.move(x - box.width * 0.35, y, { steps: 5 });
  await expect.poll(angle).toBeLessThan(-25);
  await page.mouse.up();
  await expect.poll(async () => Math.abs(await angle())).toBeLessThan(3);
});

test("in home il 3D cambia con la scarpa e non copre i link", async ({ page }) => {
  test.setTimeout(60_000); // quattro scene disegnate via software
  await page.goto("/");
  const shoe = page.getByTestId("shoe-3d");
  for (let i = 0; i < 4; i++) {
    await page.getByRole("group", { name: "Cambia scarpa" }).getByRole("button").nth(i).click();
    await expect(shoe).toHaveCount(1);
    await expect(shoe).toHaveAttribute("data-ready", "true");
    await page.getByRole("link", { name: "Scopri le scarpe" }).click({ trial: true });
    await page.getByRole("link", { name: /Questa costa/ }).click({ trial: true });
  }
});

test("con movimento ridotto la scarpa non si muove da sola", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(product);
  const shoe = page.getByTestId("shoe-3d");
  await expect(shoe).toHaveAttribute("data-ready", "true");
  await page.mouse.move(5, 300);
  await page.evaluate(() => scrollTo(0, 250));
  await page.waitForTimeout(300);
  expect(Number(await shoe.getAttribute("data-angle"))).toBe(0);
});

test("con la scheda grafica la scarpa galleggia, e si ferma sotto il carrello aperto", async ({ page }) => {
  await page.addInitScript(() => { // il browser di prova disegna via software: qui lo nascondiamo per provare la versione piena
    const real = WebGLRenderingContext.prototype.getExtension;
    WebGLRenderingContext.prototype.getExtension = function (this: WebGLRenderingContext, n: string) { return n === "WEBGL_debug_renderer_info" ? null : real.call(this, n); } as typeof real;
    // Orologio simulato fluido, a passi di 30 ms.
    const frame = window.requestAnimationFrame.bind(window);
    let t = performance.now();
    performance.now = () => t;
    window.requestAnimationFrame = (f) => frame(() => f(t += 30));
  });
  await page.setViewportSize({ width: 390, height: 600 }); // meno punti da disegnare via software
  await page.goto(product);
  const shoe = page.getByTestId("shoe-3d");
  await expect(shoe).toHaveAttribute("data-ready", "true");
  const up = () => shoe.evaluate((e) => (e as HTMLElement).style.getPropertyValue("--up"));
  await expect.poll(async () => Number(await up()), { timeout: 20_000 }).toBeGreaterThan(0.5); // ingresso finito, sta salendo
  await page.getByTestId("cart-button").click();
  await expect(page.getByRole("dialog", { name: /Carrello/ })).toBeVisible();
  // Se la scena non si fermasse, il valore continuerebbe a cambiare e questo controllo scadrebbe.
  await expect.poll(async () => { const before = await up(); await page.waitForTimeout(600); return (await up()) === before; }, { timeout: 10_000 }).toBe(true);
});

test("la scena in profondità si apre scorrendo e porta alle scarpe", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/");
  const scene = page.getByTestId("depth-scene");
  const at = (q: number) => scene.evaluate((e, q) => scrollTo(0, e.getBoundingClientRect().top + scrollY + (e.clientHeight - innerHeight) * q), q);
  await at(0.05);
  await expect(scene).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await expect(scene).toHaveAttribute("data-step", "0");
  await at(1);
  await expect(scene).toHaveAttribute("data-step", "2", { timeout: 20_000 });
  const link = scene.getByRole("link", { name: "Mocassino effetto camoscio" });
  await expect(link).toBeInViewport();
  await link.click();
  await expect(page).toHaveURL(/mocassino-donna-effetto-camoscio-cuoio/);
});

test("senza WebGL resta la foto", async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto(product);
  await page.waitForLoadState("networkidle");
  const shoe = page.getByTestId("shoe-3d");
  await expect(shoe).not.toHaveAttribute("data-ready", "true");
  await expect(shoe.locator("img")).toHaveCSS("opacity", "1");
  await expect(page.getByText("Trascina la scarpa per girarla")).toBeHidden();
});

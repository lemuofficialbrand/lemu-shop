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

test("senza WebGL resta la foto", async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto(product);
  await page.waitForLoadState("networkidle");
  const shoe = page.getByTestId("shoe-3d");
  await expect(shoe).not.toHaveAttribute("data-ready", "true");
  await expect(shoe.locator("img")).toHaveCSS("opacity", "1");
  await expect(page.getByText("Trascina la scarpa per girarla")).toBeHidden();
});

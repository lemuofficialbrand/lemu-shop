import AxeBuilder from "@axe-core/playwright";
import { addToCart, expect, test } from "./helpers";

const pages = ["/", "/scarpe", "/scarpe?categoria=basse&colore=Blu", "/prodotti/stivaletto-donna-elasticizzato-con-tacco-sottile-bordeaux", "/prodotti/sneaker-donna-con-platform-beige", "/prodotti/chelsea-boot-donna-con-suola-carrarmato-nero", "/prodotti/stivaletto-donna-elasticizzato-con-tacco-largo-blu", "/carrello", "/guida-taglie", "/spedizioni-e-resi", "/contatti", "/privacy"];

for (const path of pages) {
  test(`larghezza, immagini e accessibilità: ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    const step = page.viewportSize()!.height * 0.8;
    const height = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < height; y += step) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(40); }
    await page.waitForLoadState("networkidle");
    const { inner, wide } = await page.evaluate(() => ({ inner: document.documentElement.clientWidth, wide: document.documentElement.scrollWidth }));
    expect(inner).toBe(page.viewportSize()!.width);
    expect(wide, "nessuno scorrimento orizzontale").toBeLessThanOrEqual(inner);
    const broken = await page.locator("img").evaluateAll((all) => (all as HTMLImageElement[]).filter((i) => i.complete && !i.naturalWidth).map((i) => i.src));
    expect(broken).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  });
}

/** Contrasto misurato sui colori realmente disegnati, non dichiarati. */
test("contrasto dei bottoni principali almeno 4,5:1", async ({ page }) => {
  const ratio = (el: Element) => {
    const rgb = (c: string) => { const x = document.createElement("canvas").getContext("2d")!; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    const s = getComputedStyle(el); const a = lum(rgb(s.color)), b = lum(rgb(s.backgroundColor));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  await page.goto("/");
  for (let i = 0; i < 4; i++) { // ogni campo colore della hero
    await page.getByRole("group", { name: "Cambia scarpa" }).getByRole("button").nth(i).click();
    await page.waitForTimeout(450);
    expect(await page.getByRole("link", { name: "Scopri le scarpe" }).evaluate(ratio)).toBeGreaterThan(4.5);
    expect(await page.getByTestId("cart-button").evaluate(ratio)).toBeGreaterThan(4.5);
  }
  await page.goto("/prodotti/mocassino-donna-effetto-camoscio-cuoio");
  expect(await page.getByTestId("add-to-cart").evaluate(ratio)).toBeGreaterThan(4.5);
});

test("carrello aperto: accessibile, senza sbordare, si chiude con Esc", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await addToCart(page, "decollete-donna-con-tacco-basso-a-rocchetto-bordeaux", "37");
  await page.waitForTimeout(400);
  const box = (await page.getByRole("dialog").boundingBox())!;
  const { width } = page.viewportSize()!;
  expect(box.width, "su desktop è un pannello laterale").toBe(Math.min(width, 480));
  expect(box.x + box.width).toBe(width);
  const { violations } = await new AxeBuilder({ page }).include("dialog[open]").withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByTestId("add-to-cart")).toBeFocused();
});

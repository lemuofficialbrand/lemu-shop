import { test as base, expect, type Page } from "@playwright/test";
import postgres from "postgres";

export const sql = postgres("postgres://lemu:lemu@localhost:5432/lemu_test", { max: 2 });
export const PAY = "http://localhost:4010/pay";

/** Ogni pagina viene sorvegliata: errori in console, eccezioni e risposte 4xx/5xx non previste fanno fallire il test. */
export const test = base.extend<{ allow: RegExp[] }>({
  allow: [async ({}, use) => { await use([]); }, { auto: true }],
  page: async ({ page, allow }, use) => {
    const problems: string[] = [];
    const note = (s: string) => { if (!/GL Driver Message/.test(s) && !allow.some((r) => r.test(s))) problems.push(s); };
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") note(`console: ${m.text()}`); });
    page.on("pageerror", (e) => note(`eccezione: ${e.message}`));
    page.on("response", (r) => { if (r.status() >= 400) note(`rete ${r.status()}: ${r.url()}`); });
    page.on("requestfailed", (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText ?? "")) note(`rete: ${r.url()} ${r.failure()?.errorText}`); });
    await use(page);
    expect(problems, "nessun errore in console o in rete").toEqual([]);
  },
});
export { expect };

export async function variant(slug: string, size: string) {
  const [v] = await sql<{ id: number; stock: number; reserved: number; price: number }[]>`
    select v.id, v.stock, v.reserved, c.price_cents as price from variants v join product_colors c on c.id = v.color_id where c.slug = ${slug} and v.size = ${size}`;
  return v!;
}

export async function addToCart(page: Page, slug: string, size: string) {
  await page.goto(`/prodotti/${slug}`);
  await page.getByRole("radio", { name: size, exact: true }).check();
  await page.getByTestId("add-to-cart").click();
  await expect(page.getByRole("dialog", { name: /Carrello/ })).toBeVisible();
}

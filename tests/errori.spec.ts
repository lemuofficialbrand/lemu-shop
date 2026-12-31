import { addToCart, expect, sql, test, variant } from "./helpers";

test.describe("pagamento in caricamento", () => {
  test("il bottone mostra lo stato e blocca i doppi clic", async ({ page }) => {
    await addToCart(page, "ballerina-donna-a-punta-stampa-cocco-nero", "36");
    let calls = 0;
    await page.route("**/api/checkout", async (r) => { calls++; await new Promise((ok) => setTimeout(ok, 900)); await r.continue(); });
    const button = page.getByTestId("checkout");
    await button.click();
    await expect(button).toBeDisabled();
    await expect(button).toHaveText("Apro il pagamento…");
    await expect(page.getByRole("heading", { name: "Pagamento di prova" })).toBeVisible();
    expect(calls).toBe(1);
  });
});

test.describe("Stripe non risponde", () => {
  test.use({ allow: [/502/] });
  test("messaggio chiaro, carrello intatto, scorte liberate", async ({ page, isMobile }) => {
    const slug = "stivaletto-donna-chelsea-con-tacco-in-legno-marrone";
    const size = isMobile ? "37" : "38";
    await addToCart(page, slug, size);
    await page.getByTestId("checkout").click();
    await expect(page.getByRole("alert").filter({ hasText: "Non ti è stato addebitato nulla" })).toBeVisible();
    await expect(page.getByTestId("checkout")).toBeEnabled();
    await expect(page.getByTestId("quantity")).toHaveText("1");
    expect((await variant(slug, size)).reserved).toBe(0);
  });
});

test.describe("scorte e prezzi cambiati nel frattempo", () => {
  test.use({ allow: [/409/] });
  test("ultimo paio venduto ad altri", async ({ page, isMobile }) => {
    const slug = "tronchetto-donna-basso-scollato-tortora";
    const size = isMobile ? "37" : "38";
    await addToCart(page, slug, size);
    await page.waitForLoadState("networkidle");
    await sql`update variants set stock = 0 where id = ${(await variant(slug, size)).id}`;
    await page.getByTestId("checkout").click();
    await expect(page.getByText(/esaurito, lo abbiamo tolto/)).toBeVisible();
    await expect(page.getByText("Il carrello è vuoto.")).toBeVisible();
  });

  test("prezzo aggiornato: nessun addebito a sorpresa", async ({ page, isMobile }) => {
    const slug = isMobile ? "stivaletto-punta-tacco-sottile-nero" : "tronchetto-tacco-largo-camoscio-marrone";
    await addToCart(page, slug, "36");
    await page.waitForLoadState("networkidle");
    await sql`update product_colors set price_cents = price_cents + 500 where slug = ${slug}`;
    await page.getByTestId("checkout").click();
    await expect(page.getByText(/il prezzo è cambiato/)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(slug));
  });
});

test.describe("senza rete", () => {
  test.use({ allow: [/ERR_INTERNET_DISCONNECTED|ERR_FAILED/] });
  test("avvisa e permette di riprovare", async ({ page, context }) => {
    await addToCart(page, "ballerina-donna-a-punta-stampa-cocco-nero", "41");
    await context.setOffline(true);
    await page.getByTestId("checkout").click();
    await expect(page.getByText(/sia offline/)).toBeVisible();
    await expect(page.getByTestId("checkout")).toBeEnabled();
  });
});

test("tornando indietro da Stripe il carrello resta e si può riprovare", async ({ page, isMobile }) => {
  const slug = "stivale-donna-arricciato-con-tacco-sottile-testa-di-moro";
  const size = isMobile ? "37" : "38";
  await addToCart(page, slug, size);
  await page.getByRole("button", { name: "Aumenta" }).click();
  await page.getByRole("button", { name: "Aumenta" }).click(); // tutte e 3 le paia
  await page.getByTestId("checkout").click();
  await page.getByRole("link", { name: "Torna al negozio" }).click();
  await expect(page.getByText("Pagamento annullato")).toBeVisible();
  await expect(page.getByTestId("quantity")).toHaveText("3");
  await page.getByTestId("checkout").click();
  await expect(page.getByRole("heading", { name: "Pagamento di prova" })).toBeVisible();
  expect((await variant(slug, size)).reserved).toBe(3);
});

test.describe("pagine che non esistono", () => {
  test.use({ allow: [/404/] });
  test("404 con una via d'uscita", async ({ page }) => {
    await page.goto("/prodotti/non-esiste");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Passo falso.");
    await expect(page.getByRole("link", { name: "Guarda le scarpe" })).toBeVisible();
  });
});

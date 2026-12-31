import { addToCart, expect, sql, test, variant } from "./helpers";

test("dalla homepage all'ordine pagato", async ({ page, isMobile }) => {
  const slug = "stivaletto-donna-stile-chelsea-con-tacco-largo-bordeaux";
  const size = isMobile ? "37" : "38";
  const before = await variant(slug, size);

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Comode");
  await page.getByRole("link", { name: "Scopri le scarpe" }).click();
  await expect(page).toHaveURL(/\/scarpe$/);
  await page.getByRole("button", { name: size, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`taglia=${size}`));
  await page.getByLabel("Colore").selectOption("Bordeaux");
  await expect(page.getByTestId("result-count")).toHaveText("7 modelli");
  await page.getByTestId("product-card").filter({ hasText: "Stivaletto stile chelsea" }).click();
  await expect(page).toHaveURL(new RegExp(slug));

  await page.getByRole("radio", { name: size, exact: true }).check();
  await page.getByTestId("add-to-cart").click();
  const drawer = page.getByRole("dialog", { name: /Carrello/ });
  await expect(drawer.getByTestId("cart-total")).toHaveText(/49,95/);

  await drawer.getByRole("button", { name: "Aumenta" }).click();
  await expect(drawer.getByTestId("quantity")).toHaveText("2");
  await expect(drawer.getByTestId("cart-total")).toHaveText(/99,90/);
  await drawer.getByRole("button", { name: "Diminuisci" }).click();
  await expect(drawer.getByTestId("cart-total")).toHaveText(/49,95/);

  await drawer.getByRole("button", { name: /^Rimuovi/ }).click();
  await expect(drawer.getByText("Il carrello è vuoto.")).toBeVisible();
  await drawer.getByRole("button", { name: "Chiudi" }).click();
  await expect(drawer).toBeHidden();

  await page.getByTestId("add-to-cart").click();
  await page.reload(); // il carrello resta
  await expect(page.getByTestId("cart-button")).toContainText("1");
  await page.getByTestId("cart-button").click();

  await page.getByTestId("checkout").click();
  await expect(page.getByRole("heading", { name: "Pagamento di prova" })).toBeVisible();
  expect((await variant(slug, size)).reserved).toBe(before.reserved + 1);

  await page.getByRole("button", { name: "Paga" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Grazie, ci siamo.");
  await expect(page.getByText(/La conferma arriva a cliente@example.com/)).toBeVisible();
  await expect(page.getByTestId("cart-button")).not.toContainText("1");

  const after = await variant(slug, size);
  expect(after).toMatchObject({ stock: before.stock - 1, reserved: before.reserved });
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const mails = await sql`select kind from emails where order_id = ${id} order by kind`;
  expect(mails.map((m) => m.kind)).toEqual(["merchant_new_order", "order_confirmed"]);
});

test("cambiando colore la taglia scelta resta", async ({ page }) => {
  await page.goto("/prodotti/stivaletto-donna-con-cinturino-e-fibbia-dorata-cuoio");
  await page.getByRole("radio", { name: "39", exact: true }).check();
  await page.getByRole("link", { name: "Testa di moro", exact: true }).click();
  await expect(page).toHaveURL(/testa-di-moro/);
  await expect(page.getByRole("radio", { name: "39", exact: true })).toBeChecked();
  await expect(page.getByText("43,95 €").first()).toBeVisible();
});

test("senza taglia: errore chiaro e niente nel carrello", async ({ page }) => {
  await page.goto("/prodotti/mocassino-donna-effetto-camoscio-cuoio");
  await page.getByTestId("add-to-cart").click();
  await expect(page.getByText("Scegli la taglia per continuare.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "36", exact: true })).toBeFocused();
  await expect(page.getByTestId("cart-button")).not.toContainText("1");
});

test("quantità limitata alle scorte", async ({ page }) => {
  await addToCart(page, "decollete-donna-con-tacco-largo-nero", "40");
  const plus = page.getByRole("button", { name: "Aumenta" });
  await plus.click(); await plus.click();
  await expect(page.getByTestId("quantity")).toHaveText("3");
  await expect(plus).toBeDisabled();
});

test("condizioni di spedizione e reso accanto al bottone d'acquisto", async ({ page }) => {
  await page.goto("/prodotti/mocassino-donna-effetto-camoscio-cuoio");
  const box = page.getByTestId("conditions");
  await expect(box).toContainText("Gratuita");
  await expect(box).toContainText("9,90");
  await expect(box).toContainText("30 giorni, spedizione di ritorno a tuo carico");
  const cta = (await page.getByTestId("add-to-cart").boundingBox())!;
  expect((await box.boundingBox())!.y - (cta.y + cta.height)).toBeLessThan(40);
});

test("il bottone d'acquisto resta raggiungibile scorrendo", async ({ page, isMobile }) => {
  test.skip(!isMobile, "solo telefono");
  await page.goto("/prodotti/mocassino-donna-effetto-camoscio-cuoio");
  const bar = page.locator(".buybar");
  await expect(bar).toBeHidden();
  await page.evaluate(() => scrollTo(0, 1800));
  await expect(bar).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await expect(bar).toBeHidden();
});

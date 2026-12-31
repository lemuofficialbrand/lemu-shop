/** Scarica le foto prodotto indicate in data/catalog.json dentro public/foto. */
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import catalog from "../data/catalog.json";
for (const c of catalog.flatMap((p) => p.colors)) {
  const file = `public${c.image}`;
  if (existsSync(file)) continue;
  const res = await fetch(c.source);
  if (!res.ok) throw new Error(`${c.slug}: HTTP ${res.status}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  console.log(file);
}

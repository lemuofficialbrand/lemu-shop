import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL mancante: copia .env.example in .env");

// In sviluppo il modulo viene ricaricato a ogni modifica: riusa la stessa connessione.
const store = globalThis as unknown as { lemuSql?: ReturnType<typeof postgres> };
// prepare:false serve ai pooler in modalità transazione (Neon, Supabase).
export const client = (store.lemuSql ??= postgres(url, { max: 10, prepare: false }));
export const db = drizzle(client, { schema });
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

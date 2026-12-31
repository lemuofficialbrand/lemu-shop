import { migrate } from "drizzle-orm/postgres-js/migrator";
import { client, db } from "../lib/db";
await migrate(db, { migrationsFolder: "drizzle" });
console.log("Database aggiornato.");
await client.end();

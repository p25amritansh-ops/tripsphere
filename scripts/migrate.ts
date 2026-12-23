// Applies migrations to DATABASE_URL. The embedded database migrates itself on start.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL first");
const client = postgres(url, { max: 1, prepare: false });
migrate(drizzle(client), { migrationsFolder: "drizzle" }).then(() => console.log("Migrations applied")).finally(() => client.end());

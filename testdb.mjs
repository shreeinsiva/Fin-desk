import { getDb, closeDb } from "./src/shared/db.mjs";

const db = await getDb();
console.log("connected to database:", db.databaseName);
console.log("ping:", await db.command({ ping: 1 }));
await closeDb();
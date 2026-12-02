import { readFile } from "node:fs/promises";
import { pool, query } from "./db.js";

try {
  const schema = await readFile(new URL("../database/schema.sql", import.meta.url), "utf8");
  await query(schema);
  console.log("Database schema initialized.");
} finally {
  await pool.end();
}

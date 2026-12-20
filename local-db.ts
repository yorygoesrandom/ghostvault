import { drizzle as local } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
export function localDb(path: string) {
  return local(new PGlite(path));
}

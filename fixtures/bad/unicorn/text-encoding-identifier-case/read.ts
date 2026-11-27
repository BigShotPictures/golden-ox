import { readFileSync } from "node:fs";

export function readSettings(path: string) {
  return readFileSync(path, "UTF-8");
}

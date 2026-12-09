// A JSON file that may legitimately be absent. Missing is null; anything else is an error that names
// the file. The older pattern, `try { read } catch { return empty }`, turned a corrupt file or a
// permission error into an empty page that looked like success (audit 2026-12-09, lane 2).
import { readFileSync } from "node:fs";

export function readOptionalJson<T = unknown>(path: string): T | null {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Error(`could not read ${path}: ${(e as Error).message}`, { cause: e });
  }
  try {
    return JSON.parse(text) as T;
  } catch (e) {
    throw new Error(`${path} is not valid JSON: ${(e as Error).message}`, { cause: e });
  }
}

// Site-wide data (wraps the "site" content collection). Link helpers live in inline.ts (one rule for all links).
import { getEntry } from "astro:content";
export { resolveHref, linkAttrs } from "./inline";

export async function getSiteData() {
  const entry = await getEntry("site", "site");
  if (!entry) throw new Error("src/content/site.json is missing");
  return entry.data;
}

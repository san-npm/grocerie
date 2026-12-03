import { cache } from "react";
import { kv } from "@vercel/kv";
import { unstable_noStore as noStore } from "next/cache";
import { wines as defaultWines, type Wine } from "@/data/wines";
import catalogue from "@/data/catalogue.json";

// Source of truth for "wines" and "content" is the shared KV (same Redis
// instance connected to both vinsfins and grocerie). Vinsfins migrated
// away from the public blob store because blob URLs leaked internal
// fields (stock / supplier / barcode). Grocerie now follows suit:
// reads/writes only go through KV, and a KV miss or outage returns the
// bundled fallback. The legacy blob store is retired.
const KV_PREFIX = "data:";

export async function loadData(key: string, fallback: unknown): Promise<unknown> {
  noStore();
  // The wine catalogue is bundled, not read from KV: the ~540 KB value used up
  // the free KV plan's monthly bandwidth in about two days. KV keeps only the
  // small keys (stock counters, order flags, rate limits). Edit
  // data/catalogue.json to change wines.
  if (key === "wines") return catalogue;
  try {
    const cached = await kv.get<unknown>(`${KV_PREFIX}${key}`);
    if (cached !== null && cached !== undefined) return cached;
  } catch {
    // KV outage: bundled fallback. Blob store is retired.
  }
  return fallback;
}

export async function saveData(key: string, data: unknown): Promise<void> {
  // KV is the sole writable store. Public blob writes were dropped in
  // the 2026-05-23 audit — they used `access: "public"` with
  // `addRandomSuffix: false`, exposing the raw JSON at a guessable URL.
  // KV is server-side-only and the public reader API (/api/public/*)
  // already serves whatever subset of fields is intentionally public.
  await kv.set(`${KV_PREFIX}${key}`, data);
}

// One KV read per page render: generateMetadata and the /cave layouts share
// it. Pages only. Checkout and stock reservation keep calling loadData so
// they always read fresh stock.
export const loadWines = cache(async () => (await loadData("wines", defaultWines)) as Wine[]);

// Strip internal fields (stock / supplier / barcode) before a wine leaves
// the server. The shared KV stores the full record so server-side stock
// reservation works; we just don't expose those fields to the browser.
export function publicWine(w: Wine): Omit<Wine, "stock"> {
  return {
    id: w.id,
    name: w.name,
    region: w.region,
    country: w.country,
    grape: w.grape,
    category: w.category,
    section: w.section,
    description: w.description,
    priceGlass: w.priceGlass,
    priceBottle: w.priceBottle,
    priceShop: w.priceShop,
    image: w.image,
    isAvailable: w.isAvailable,
    isFeatured: w.isFeatured,
    isOrganic: w.isOrganic,
    isBiodynamic: w.isBiodynamic,
    isNatural: w.isNatural,
  };
}

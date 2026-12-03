import { kv } from "@vercel/kv";
import { unstable_noStore as noStore } from "next/cache";

// Source of truth for "wines" and "content" is the shared KV (same Redis
// instance connected to both vinsfins and grocerie). Vinsfins migrated
// away from the public blob store because blob URLs leaked internal
// fields (stock / supplier / barcode). Grocerie now follows suit:
// reads/writes only go through KV, and a KV miss or outage returns the
// bundled fallback. The legacy blob store is retired.
const KV_PREFIX = "data:";

export async function loadData(key: string, fallback: unknown): Promise<unknown> {
  noStore();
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

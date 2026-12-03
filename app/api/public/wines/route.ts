import { NextResponse } from "next/server";
import { loadData, publicWine } from "@/lib/storage";
import { wines as defaultWines, type Wine } from "@/data/wines";

export async function GET() {
  const all = (await loadData("wines", defaultWines)) as Wine[];
  return NextResponse.json(all.map(publicWine));
}

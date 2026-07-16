import { NextResponse } from "next/server";

import { getDatabase } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await getDatabase().healthCheck();
  return NextResponse.json({ status: "ok", database: "ok" });
}

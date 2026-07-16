import { NextResponse } from "next/server";

import { getDatabase } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  getDatabase().prepare("SELECT 1").get();
  return NextResponse.json({ status: "ok", database: "ok" });
}

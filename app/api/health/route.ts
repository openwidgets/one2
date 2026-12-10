import { NextResponse } from "next/server";

/** Public liveness probe. Do not disclose deployment configuration here. */
export async function GET() {
  return NextResponse.json({ status: "ok" });
}

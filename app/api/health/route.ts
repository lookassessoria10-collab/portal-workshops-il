import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    ok: true,
    app: "portal-workshops-il",
    timezone: process.env.APP_TIMEZONE ?? "America/Bahia"
  });
}

import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const host = searchParams.get("host");

  if (!host) {
    return NextResponse.json({ error: "Parâmetro 'host' é obrigatório." }, { status: 400 });
  }

  const cacheUrl = `https://api.ssllabs.com/api/v3/analyze?host=${encodeURIComponent(
    host,
  )}&fromCache=on&maxAge=24`;

  const cacheResponse = await fetch(cacheUrl, { cache: "no-store" });
  const cacheData = await cacheResponse.json();

  const statusMessage =
    typeof cacheData?.statusMessage === "string" ? cacheData.statusMessage : "";
  const cacheMiss =
    cacheData?.status === "ERROR" &&
    /cache|cached|too old/i.test(statusMessage);

  if (!cacheMiss) {
    return NextResponse.json(cacheData, { status: cacheResponse.status });
  }

  const freshUrl = `https://api.ssllabs.com/api/v3/analyze?host=${encodeURIComponent(
    host,
  )}&startNew=on&all=done`;

  const freshResponse = await fetch(freshUrl, { cache: "no-store" });
  const freshData = await freshResponse.json();

  return NextResponse.json(freshData, { status: freshResponse.status });
}

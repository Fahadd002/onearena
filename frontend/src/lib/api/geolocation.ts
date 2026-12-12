import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  if (type === "reverse") {
    const lat = searchParams.get("lat");
    const lng = searchParams.get("lng");
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      { headers: { "User-Agent": "TurfBook/1.0" } },
    );
    const data = await res.json();
    return NextResponse.json(data);
  }
  if (type === "search") {
    const q = searchParams.get("q");
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q || "")}`,
      { headers: { "User-Agent": "TurfBook/1.0" } },
    );
    const data = await res.json();
    return NextResponse.json(data);
  }
  return NextResponse.json({ error: "Invalid type" }, { status: 400 });
}
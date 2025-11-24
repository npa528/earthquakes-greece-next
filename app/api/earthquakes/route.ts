import { NextRequest, NextResponse } from "next/server";
import { buildNOAUrl, parseQuakeML } from "@/src/lib/quakeService";
import { URL_PARAMS } from "@/src/lib/config";

export const runtime = "nodejs";        // ✅ force Node runtime
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const hoursParam = searchParams.get("hours");
  const parsedHours = hoursParam
    ? Number(hoursParam)
    : URL_PARAMS.LAST_HOURS_DEFAULT;

  const hours =
    Number.isFinite(parsedHours) && parsedHours > 0 && parsedHours <= 168
      ? parsedHours
      : URL_PARAMS.LAST_HOURS_DEFAULT;

  const now = new Date();
  const start = new Date(now.getTime() - hours * 60 * 60 * 1000);

  try {
    const url = buildNOAUrl(start, now);
    console.log("[/api/earthquakes] Fetching:", url.toString());

    // Optional: simple timeout using AbortController
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s

    const res = await fetch(url.toString(), {
      cache: "no-store",
      signal: controller.signal
    }).catch((err) => {
      console.error("[/api/earthquakes] Fetch error:", err);
      throw err;
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      console.error(
        "[/api/earthquakes] Upstream error status:",
        res.status,
        res.statusText
      );
      return NextResponse.json(
        {
          error: "Upstream NOA service error",
          status: res.status
        },
        { status: 502 }
      );
    }

    const xml = await res.text();
    if (!xml.trim()) {
      console.warn("[/api/earthquakes] Empty XML response");
      return NextResponse.json({
        quakes: [],
        count: 0,
        hours,
        fetchedAt: new Date().toISOString()
      });
    }

    let quakes;
    try {
      quakes = await parseQuakeML(xml);
    } catch (parseErr) {
      console.error("[/api/earthquakes] XML parse error:", parseErr);
      return NextResponse.json(
        { error: "Failed to parse QuakeML from NOA" },
        { status: 500 }
      );
    }

    console.log("[/api/earthquakes] Parsed quakes:", quakes.length);

    return NextResponse.json({
      count: quakes.length,
      quakes,
      hours,
      fetchedAt: new Date().toISOString()
    });
  } catch (error: any) {
    if (error?.name === "AbortError") {
      console.error("[/api/earthquakes] Request to NOA timed out");
      return NextResponse.json(
        { error: "Request to NOA timed out" },
        { status: 504 }
      );
    }

    console.error("[/api/earthquakes] Unexpected error:", error);
    return NextResponse.json(
      { error: "Failed to fetch earthquakes" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server"
import { fetchMetaLeaderboard, MetaUpstreamError } from "@/lib/meta-upstream"

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
}

export async function GET(request: Request) {
  try {
    const reqUrl = new URL(request.url)
    const from = reqUrl.searchParams.get("from")
    const to = reqUrl.searchParams.get("to")

    if (!from || !to || !/^\d+$/.test(from) || !/^\d+$/.test(to)) {
      return NextResponse.json({ error: "from and to unix timestamps are required" }, { status: 400 })
    }

    const ranked = await fetchMetaLeaderboard(from, to)

    // Months that have fully ended never change: let the CDN cache them (past winners / month switcher).
    const ended = Number(to) < Math.floor(Date.now() / 1000) - 86400
    const headers = ended ? { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } : NO_STORE

    return NextResponse.json(ranked, { headers })
  } catch (error) {
    if (error instanceof MetaUpstreamError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: NO_STORE })
    }
    console.error("Error fetching Metaspins leaderboard:", error)
    return NextResponse.json({ error: "Failed to fetch leaderboard" }, { status: 500, headers: NO_STORE })
  }
}

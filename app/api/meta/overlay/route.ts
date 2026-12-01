import { NextResponse } from "next/server"
import { resolveVariantRange } from "@/lib/leaderboard-dates"
import { getMetaStreamerVariant, prizeForRank } from "@/lib/leaderboard-variants"
import { fetchMetaLeaderboard, MetaUpstreamError } from "@/lib/meta-upstream"

/**
 * Data feed for the OBS overlay.
 * Cached at Vercel's CDN for 5 minutes, so any number of overlays / refreshes share ONE
 * function invocation (and one upstream API call) per 5 minutes.
 */
const CACHE = { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=300" }

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const count = Math.max(1, Math.min(100, parseInt(searchParams.get("count") ?? "5", 10) || 5))

  const config = getMetaStreamerVariant()
  const range = resolveVariantRange(config, searchParams)

  try {
    const board = (await fetchMetaLeaderboard(String(range.fromUnix), String(range.toUnix))).slice(0, count)
    const players = board.map((p) => ({
      id: p.id,
      username: p.username,
      wagered: p.wagered,
      rank: p.rank,
      prize: prizeForRank(config.prizeMap, p.rank),
    }))
    return NextResponse.json({ range: { startAt: range.startAt, endAt: range.endAt }, players }, { headers: CACHE })
  } catch (error) {
    const status = error instanceof MetaUpstreamError ? error.status : 500
    // short cache on errors so a blip doesn't hammer the upstream
    return NextResponse.json(
      { error: "Failed to load" },
      { status, headers: { "Cache-Control": "public, s-maxage=30" } }
    )
  }
}

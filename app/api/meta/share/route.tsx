import { ImageResponse } from "next/og"
import { resolveVariantRange } from "@/lib/leaderboard-dates"
import { getMetaStreamerVariant, prizeForRank } from "@/lib/leaderboard-variants"
import { fetchMetaLeaderboard } from "@/lib/meta-upstream"

export const dynamic = "force-dynamic"

function mask(name: string): string {
  return name.length <= 3 ? name : `${name.slice(0, 3)}***${name.slice(-3)}`
}

/** Share card (PNG). GET /api/meta/share?rank=1[&start=YYYY-MM-DD&end=YYYY-MM-DD] */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const rank = Math.max(1, Math.min(20, parseInt(searchParams.get("rank") ?? "1", 10) || 1))

  const config = getMetaStreamerVariant()
  const range = resolveVariantRange(config, searchParams)

  let player: { username: string; wagered: number } | undefined
  try {
    const board = await fetchMetaLeaderboard(String(range.fromUnix), String(range.toUnix))
    player = board[rank - 1]
  } catch {
    // fall through to 404 below
  }
  if (!player) return new Response("Player not found", { status: 404 })

  const prize = prizeForRank(config.prizeMap, rank)
  const wagered = player.wagered.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const green = "#78FF00"

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(circle at 50% 30%, #11260a 0%, #000 70%)",
          color: "white",
          border: `6px solid ${green}`,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 34, letterSpacing: 8, color: green }}>STREAMING SHACK</div>
        <div style={{ display: "flex", fontSize: 26, opacity: 0.7, marginTop: 6 }}>
          Metaspins Wager Race · {range.startAt} → {range.endAt}
        </div>
        <div style={{ display: "flex", fontSize: 150, fontWeight: 900, color: green, marginTop: 30 }}>#{rank}</div>
        <div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>{mask(player.username)}</div>
        <div style={{ display: "flex", fontSize: 40, marginTop: 16, opacity: 0.9 }}>${wagered} wagered</div>
        {prize > 0 && (
          <div style={{ display: "flex", fontSize: 44, marginTop: 14, color: green, fontWeight: 800 }}>
            Prize: ${prize.toLocaleString()}
          </div>
        )}
        <div style={{ display: "flex", fontSize: 24, marginTop: 36, opacity: 0.6 }}>streamingshack-leaderboard.vercel.app/meta</div>
      </div>
    ),
    { width: 1200, height: 630 }
  )
}

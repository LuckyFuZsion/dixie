const DEFAULT_SLUG = "streamingshack"
const DEFAULT_API_BASE = "https://circustance.de/v2"

type UpstreamPlayer = {
  playerId?: number | string
  userId?: number | string
  username?: string
  bets?: number
  totalWagered?: number
}

export type MetaPlayer = {
  id: string
  username: string
  wagered: number
  prize: number
  rank: number
}

export class MetaUpstreamError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Fetch + normalise + rank the Metaspins (circustance) leaderboard for a unix range. */
export async function fetchMetaLeaderboard(from: string, to: string): Promise<MetaPlayer[]> {
  const apiKey = process.env.METASPINS_API_KEY
  const slug = process.env.METASPINS_SLUG || DEFAULT_SLUG
  const apiBase = process.env.METASPINS_API_BASE || DEFAULT_API_BASE

  if (!apiKey) throw new MetaUpstreamError("Metaspins API key not configured", 500)

  const response = await fetch(`${apiBase}/${slug}/${apiKey}?from=${from}&to=${to}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  })
  if (!response.ok) throw new MetaUpstreamError(`Upstream error ${response.status}`, response.status)

  const data = (await response.json()) as { players?: UpstreamPlayer[] }
  const players = Array.isArray(data.players) ? data.players : []

  return players
    .map((entry, index) => ({
      id: String(entry.playerId ?? entry.userId ?? index + 1),
      username: entry.username ?? `Player${index + 1}`,
      wagered: Number(entry.bets ?? entry.totalWagered ?? 0),
      prize: 0,
      rank: index + 1,
    }))
    .sort((a, b) => b.wagered - a.wagered)
    .map((item, idx) => ({ ...item, rank: idx + 1 }))
}

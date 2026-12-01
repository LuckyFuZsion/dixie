"use client"

import { useEffect, useState } from "react"

type Player = { id: string; username: string; wagered: number; rank: number; prize: number }
type Feed = { range: { startAt: string; endAt: string }; players: Player[] }

const POLL_MS = 5 * 60 * 1000 // matches the 5-minute CDN cache; data only changes every ~15 min
const mask = (n: string) => (n.length <= 3 ? n : `${n.slice(0, 3)}***${n.slice(-3)}`)
const usd = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 })

export default function OverlayClient() {
  const [feed, setFeed] = useState<Feed | null>(null)

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    const count = Math.max(1, Math.min(10, parseInt(sp.get("count") ?? "5", 10) || 5))
    const start = sp.get("start")
    const end = sp.get("end")
    // Identical URL on every poll (no cache-buster) so the CDN can serve it.
    const qs = new URLSearchParams({ count: String(count) })
    if (start && end) {
      qs.set("start", start)
      qs.set("end", end)
    }
    const url = `/api/meta/overlay?${qs}`
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch(url)
        if (res.ok && !cancelled) setFeed((await res.json()) as Feed)
      } catch {
        // keep showing the last good data
      }
    }
    load()
    const id = setInterval(load, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  return (
    <>
      <style>{`html,body{background:transparent !important;overflow:hidden}`}</style>
      <div
        style={{
          width: 460,
          padding: 16,
          color: "white",
          fontFamily: "system-ui, sans-serif",
          textShadow: "0 2px 6px rgba(0,0,0,0.9)",
        }}
      >
        <div
          style={{
            background: "rgba(0,0,0,0.72)",
            border: "2px solid #78FF00",
            borderRadius: 16,
            padding: "14px 16px",
            boxShadow: "0 0 24px rgba(120,255,0,0.35)",
          }}
        >
          <div style={{ color: "#78FF00", fontWeight: 900, letterSpacing: 3, fontSize: 18 }}>STREAMING SHACK</div>
          <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 10 }}>
            Metaspins Wager Race{feed ? ` · ${feed.range.startAt} → ${feed.range.endAt}` : ""}
          </div>
          {(!feed || feed.players.length === 0) && (
            <div style={{ opacity: 0.7, padding: "8px 0" }}>{feed ? "Waiting for players…" : "Loading…"}</div>
          )}
          {feed?.players.map((p) => (
            <div
              key={p.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "7px 0",
                borderTop: p.rank === 1 ? "none" : "1px solid rgba(255,255,255,0.12)",
              }}
            >
              <div style={{ width: 34, fontWeight: 900, color: "#78FF00", fontSize: 18 }}>#{p.rank}</div>
              <div style={{ flex: 1, fontWeight: 700, fontSize: 17 }}>{mask(p.username)}</div>
              <div style={{ fontSize: 15, opacity: 0.9 }}>${usd(p.wagered)}</div>
              {p.prize > 0 && (
                <div style={{ width: 70, textAlign: "right", fontWeight: 800, color: "#78FF00" }}>${usd(p.prize)}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

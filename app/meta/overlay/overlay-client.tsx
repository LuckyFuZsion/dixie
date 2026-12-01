"use client"

import { useEffect, useMemo, useState } from "react"
import { Russo_One } from "next/font/google"

type Player = { id: string; username: string; wagered: number; rank: number; prize: number }
type Feed = { range: { startAt: string; endAt: string }; players: Player[] }

const tag = Russo_One({ weight: "400", subsets: ["latin"] })

const POLL_MS = 5 * 60 * 1000 // matches the 5-minute CDN cache; data only changes every ~15 min
const FADE_MS = 350
const mask = (n: string) => (n.length <= 3 ? n : `${n.slice(0, 3)}***${n.slice(-3)}`)
const usd = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 })

function hueFor(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return 85 + (h % 80)
}

/** Colour recipe per rank: bright neon pills for the podium, dark glass for the rest. */
function look(rank: number) {
  if (rank === 1)
    return {
      row: "bg-gradient-to-b from-[#B8FF66] to-[#78FF00] text-[#0a1405] shadow-[0_4px_0_#4DB800,0_0_22px_rgba(120,255,0,0.45)]",
      chip: "bg-[#0a1405]/85 text-[#78FF00]",
      prize: "bg-[#0a1405] text-[#78FF00]",
    }
  if (rank === 2)
    return {
      row: "bg-gradient-to-b from-[#D8FFA0] to-[#A6F04A] text-[#0a1405] shadow-[0_4px_0_#6fae20]",
      chip: "bg-[#0a1405]/85 text-[#B8FF66]",
      prize: "bg-[#0a1405] text-[#B8FF66]",
    }
  if (rank === 3)
    return {
      row: "bg-gradient-to-b from-[#58C70A] to-[#3a9a00] text-white shadow-[0_4px_0_#226600]",
      chip: "bg-[#0a1405]/80 text-[#78FF00]",
      prize: "bg-[#0a1405] text-[#78FF00]",
    }
  return {
    row: "border border-[#78FF00]/25 bg-gradient-to-b from-[#14260b]/95 to-[#0d1a08]/95 text-white shadow-[0_4px_0_#050a03]",
    chip: "border border-[#78FF00]/30 bg-[#78FF00]/10 text-[#B8FF66]",
    prize: "bg-[#78FF00]/15 text-[#78FF00]",
  }
}

/**
 * Options (all via the URL):
 *   ?per=3        players shown at a time (1-10, default 3)
 *   ?every=8      seconds each group stays on screen (3-60, default 8)
 *   ?start=YYYY-MM-DD&end=YYYY-MM-DD   show a specific month
 */
export default function OverlayClient() {
  const [feed, setFeed] = useState<Feed | null>(null)
  const [per, setPer] = useState(3)
  const [everyMs, setEveryMs] = useState(8000)
  const [page, setPage] = useState(0)
  const [shown, setShown] = useState(true)

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    setPer(Math.max(1, Math.min(10, parseInt(sp.get("per") ?? "3", 10) || 3)))
    setEveryMs(Math.max(3, Math.min(60, parseInt(sp.get("every") ?? "8", 10) || 8)) * 1000)

    const start = sp.get("start")
    const end = sp.get("end")
    // Identical URL on every poll (no cache-buster) so the CDN can serve it.
    const qs = new URLSearchParams({ count: "100" })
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

  // Everyone who has wagered, in rank order
  const players = useMemo(() => (feed?.players ?? []).filter((p) => p.wagered > 0), [feed])
  const pages = Math.max(1, Math.ceil(players.length / per))

  // Rotate through the groups: fade out, switch, fade in
  useEffect(() => {
    if (pages <= 1) {
      setPage(0)
      return
    }
    let swap: ReturnType<typeof setTimeout>
    const id = setInterval(() => {
      setShown(false)
      swap = setTimeout(() => {
        setPage((p) => (p + 1) % pages)
        setShown(true)
      }, FADE_MS)
    }, everyMs)
    return () => {
      clearInterval(id)
      clearTimeout(swap)
    }
  }, [pages, everyMs])

  const current = players.slice(page * per, page * per + per)
  const slots = Array.from({ length: per }, (_, i) => current[i])

  return (
    <>
      <style>{`html,body{background:transparent !important;overflow:hidden}`}</style>
      <div className="w-[520px] p-4">
        <div className="rounded-[1.75rem] border border-[#78FF00]/50 bg-[#050a03]/80 px-4 pb-4 pt-3 shadow-[0_0_40px_rgba(120,255,0,0.25)] backdrop-blur-md">
          <div className={`mb-3 flex items-center gap-2.5 px-1 text-sm uppercase tracking-[0.3em] text-[#78FF00] ${tag.className}`}>
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#78FF00] opacity-70" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#78FF00]" />
            </span>
            Streaming Shack
          </div>

          {players.length === 0 && (
            <div className="px-1 py-3 text-sm text-white/60">{feed ? "Waiting for players…" : "Loading…"}</div>
          )}

          {players.length > 0 && (
            <ol
              className="flex flex-col gap-2.5 transition-all"
              style={{
                opacity: shown ? 1 : 0,
                transform: shown ? "translateY(0)" : "translateY(-8px)",
                transitionDuration: `${FADE_MS}ms`,
              }}
            >
              {slots.map((p, i) => {
                if (!p) return <li key={`empty-${i}`} className="invisible min-h-[3.75rem]" aria-hidden />
                const c = look(p.rank)
                const h = hueFor(p.username)
                return (
                  <li
                    key={p.id}
                    className={`grid min-h-[3.75rem] grid-cols-[1.75rem_2.5rem_minmax(0,1fr)_auto_auto] items-center gap-x-3 rounded-2xl px-3 py-2.5 ${c.row}`}
                  >
                    <span className={`text-center text-xl tabular-nums ${tag.className}`}>{p.rank}</span>
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/30 text-base text-white ${tag.className}`}
                      style={{
                        background: `radial-gradient(circle at 30% 25%, hsl(${h} 95% 62%), hsl(${h + 20} 90% 30%) 62%, hsl(${h + 30} 90% 14%))`,
                        boxShadow: "inset 0 -4px 8px rgba(0,0,0,0.45), inset 0 3px 5px rgba(255,255,255,0.35)",
                        textShadow: "0 2px 3px rgba(0,0,0,0.65)",
                      }}
                    >
                      {p.username.charAt(0).toUpperCase()}
                    </span>
                    <span className={`truncate text-lg uppercase tracking-[0.08em] ${tag.className}`}>{mask(p.username)}</span>
                    <span className={`inline-flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 ${c.chip}`}>
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-[#7a5200]"
                        style={{ background: "radial-gradient(circle at 35% 30%, #FFF3A0, #F2B91E 70%)" }}
                      >
                        $
                      </span>
                      <span className={`text-sm tabular-nums ${tag.className}`}>{usd(p.wagered)}</span>
                    </span>
                    <span className="min-w-[4.25rem] text-right">
                      {p.prize > 0 && (
                        <span className={`inline-block rounded-full px-2.5 py-1 text-xs tabular-nums ${c.prize} ${tag.className}`}>
                          ${usd(p.prize)}
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ol>
          )}

          {pages > 1 && (
            <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden>
              {Array.from({ length: Math.min(pages, 12) }, (_, i) => {
                const active = pages <= 12 ? i === page : i === Math.round((page / (pages - 1)) * 11)
                return (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all duration-300 ${active ? "w-5 bg-[#78FF00]" : "w-1.5 bg-white/20"}`}
                  />
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

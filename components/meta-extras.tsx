"use client"

import { useEffect, useMemo, useState } from "react"
import { maskUsername, type LeaderboardEntry } from "@/hooks/create-leaderboard-hook"
import { utcEndOfDayUnix, utcStartOfDayUnix } from "@/lib/leaderboard-dates"
import { getMetaStreamerVariant, sumPrizePool } from "@/lib/leaderboard-variants"

export const FIRST_MONTH = "2026-07" // earliest month offered in the switcher / hall of fame
const GREEN = "text-[#78FF00]"
const font = { fontFamily: "var(--font-future)" } as const

type Range = { startAt: string; endAt: string }

export const isPlaceholder = (e: LeaderboardEntry) => e.id.startsWith("placeholder-")
export const usd = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/* ---------- months ---------- */

export function monthKey(iso: string) {
  return iso.slice(0, 7)
}

export function monthBounds(ym: string) {
  const [y, m] = ym.split("-").map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { start: `${ym}-01`, end: `${ym}-${String(last).padStart(2, "0")}` }
}

export function monthLabel(ym: string) {
  const [y, m] = ym.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(undefined, { month: "short", year: "numeric", timeZone: "UTC" })
}

export function monthsBetween(from: string, to: string) {
  const out: string[] = []
  let [y, m] = from.split("-").map(Number)
  const [ty, tm] = to.split("-").map(Number)
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`)
    m++
    if (m > 12) {
      m = 1
      y++
    }
  }
  return out
}

/* ---------- month switcher ---------- */

export function MonthSwitcher({ range, currentStart }: { range: Range; currentStart: string }) {
  if (!range.startAt) return null
  const current = monthKey(currentStart)
  // Live month + the most recent previous month only (older months live in the Hall of Fame)
  const months = monthsBetween(FIRST_MONTH, current).reverse().slice(0, 2)
  const viewing = monthKey(range.startAt)
  if (months.length < 2) return null

  return (
    <div className="mb-8 flex flex-wrap items-center justify-center gap-2" aria-label="Choose month">
      {months.map((ym) => {
        const isCurrent = ym === current
        const active = ym === viewing
        const { start, end } = monthBounds(ym)
        return (
          <a
            key={ym}
            href={isCurrent ? "/meta" : `/meta?start=${start}&end=${end}`}
            className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-widest transition ${
              active
                ? "border-[#78FF00] bg-[#78FF00]/15 text-[#78FF00]"
                : "border-white/15 text-white/60 hover:border-[#78FF00]/50 hover:text-white"
            }`}
            style={font}
          >
            {monthLabel(ym)}
            {isCurrent ? " · live" : ""}
          </a>
        )
      })}
    </div>
  )
}

/* ---------- stats strip ---------- */

export function StatsStrip({ entries, ended }: { entries: LeaderboardEntry[]; ended: boolean }) {
  const real = entries.filter((e) => !isPlaceholder(e))
  const totalWagered = real.reduce((s, e) => s + e.wagered, 0)
  const pool = sumPrizePool(getMetaStreamerVariant().prizeMap)
  const tiles = [
    { label: "Prize pool", value: `$${pool.toLocaleString()}` },
    { label: "Total wagered", value: `$${usd(totalWagered)}` },
    { label: "Racers", value: String(real.length) },
    ended
      ? { label: "Status", value: "Ended" }
      : { label: "Leader wager", value: `$${usd(real[0]?.wagered ?? 0)}` },
  ]
  return (
    <div className="mx-auto mb-10 grid max-w-3xl grid-cols-2 gap-3 md:grid-cols-4">
      {tiles.map((t) => (
        <div
          key={t.label}
          className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.01] px-3 py-4 text-center backdrop-blur-sm"
        >
          <div className={`text-lg font-extrabold tabular-nums md:text-2xl ${GREEN}`} style={font}>
            {t.value}
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.2em] text-white/50" style={font}>
            {t.label}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- rank movement (vs this visitor's last baseline, rolled every ~24h) ---------- */

type Baseline = { ts: number; ranks: Record<string, number> }
const DAY = 24 * 60 * 60 * 1000

export function useRankMovement(entries: LeaderboardEntry[], range: Range) {
  const [baseline, setBaseline] = useState<Baseline | null>(null)
  const key = range.startAt ? `meta-rankbase:${range.startAt}:${range.endAt}` : ""
  const real = useMemo(() => entries.filter((e) => !isPlaceholder(e)), [entries])

  useEffect(() => {
    if (!key || real.length === 0) return
    const current: Record<string, number> = {}
    real.forEach((e) => (current[e.id] = e.rank))
    try {
      const raw = localStorage.getItem(key)
      const stored: Baseline | null = raw ? JSON.parse(raw) : null
      if (!stored) {
        localStorage.setItem(key, JSON.stringify({ ts: Date.now(), ranks: current }))
        return
      }
      setBaseline(stored)
      if (Date.now() - stored.ts > DAY) {
        localStorage.setItem(key, JSON.stringify({ ts: Date.now(), ranks: current }))
      }
    } catch {}
  }, [key, real])

  return useMemo(() => {
    const out: Record<string, { delta: number; isNew: boolean }> = {}
    if (!baseline) return out
    for (const e of real) {
      const before = baseline.ranks[e.id]
      out[e.id] = before === undefined ? { delta: 0, isNew: true } : { delta: before - e.rank, isNew: false }
    }
    return out
  }, [baseline, real])
}

/* ---------- wager tiers ---------- */

const TIERS = [
  { name: "Diamond", min: 20000, icon: "💎", cls: "border-cyan-300/60 bg-cyan-300/10 text-cyan-200" },
  { name: "Gold", min: 5000, icon: "🥇", cls: "border-yellow-400/60 bg-yellow-400/10 text-yellow-300" },
  { name: "Silver", min: 1000, icon: "🥈", cls: "border-slate-300/50 bg-slate-300/10 text-slate-200" },
  { name: "Bronze", min: 100, icon: "🥉", cls: "border-orange-400/50 bg-orange-400/10 text-orange-300" },
] as const

export function tierFor(wagered: number) {
  return TIERS.find((t) => wagered >= t.min) ?? null
}

export function TierBadge({ wagered }: { wagered: number }) {
  const tier = tierFor(wagered)
  if (!tier) return null
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tier.cls}`}
      title={`${tier.name} tier: $${tier.min.toLocaleString()}+ wagered`}
    >
      {tier.icon} {tier.name}
    </span>
  )
}

/* ---------- biggest climber ---------- */

export type Move = { delta: number; isNew: boolean }
type Climber = { entry: LeaderboardEntry; delta: number } | null

export function useBiggestClimber(entries: LeaderboardEntry[], movement: Record<string, Move>): Climber {
  return useMemo(() => {
    let best: Climber = null
    for (const e of entries) {
      const m = movement[e.id]
      if (!m || m.isNew || isPlaceholder(e)) continue
      if (m.delta > 0 && (!best || m.delta > best.delta)) best = { entry: e, delta: m.delta }
    }
    return best
  }, [entries, movement])
}

export function ClimberBanner({ climber }: { climber: Climber }) {
  if (!climber) return null
  return (
    <div className="mx-auto mb-8 max-w-md rounded-xl border border-orange-400/40 bg-orange-400/10 px-4 py-2 text-center text-sm text-orange-200">
      🔥 Biggest climber:{" "}
      <span className="font-bold" style={font}>
        {maskUsername(climber.entry.username)}
      </span>{" "}
      <span className="font-bold text-emerald-400">▲{climber.delta}</span> since your last visit
    </div>
  )
}

/* ---------- per-entry extras: tier, climber, movement chip, gap to next, share ---------- */

export async function shareCard(rank: number, range: Range, currentStart: string) {
  const qs = new URLSearchParams({ rank: String(rank) })
  if (monthKey(range.startAt) !== monthKey(currentStart)) {
    qs.set("start", range.startAt)
    qs.set("end", range.endAt)
  }
  const res = await fetch(`/api/meta/share?${qs}`)
  if (!res.ok) return
  const blob = await res.blob()
  const file = new File([blob], `streaming-shack-rank-${rank}.png`, { type: "image/png" })
  const text = `I'm #${rank} on the Streaming Shack Metaspins wager race!`
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text, url: `${window.location.origin}/meta` })
      return
    } catch {
      return
    }
  }
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = file.name
  a.click()
  URL.revokeObjectURL(a.href)
}

export function MovementChip({ info }: { info?: { delta: number; isNew: boolean } }) {
  if (!info) return null
  if (info.isNew) return <span className="rounded px-1.5 py-0.5 text-[10px] font-bold text-[#78FF00] bg-[#78FF00]/15">NEW</span>
  if (info.delta > 0) return <span className="text-xs font-bold text-emerald-400" title="Places gained">▲{info.delta}</span>
  if (info.delta < 0) return <span className="text-xs font-bold text-red-400" title="Places lost">▼{Math.abs(info.delta)}</span>
  return null
}

export function EntryExtras({
  entry,
  prev,
  movement,
  range,
  currentStart,
  showMovement = false,
  climberId,
  align = "center",
}: {
  entry: LeaderboardEntry
  prev?: LeaderboardEntry
  movement: Record<string, { delta: number; isNew: boolean }>
  range: Range
  currentStart: string
  showMovement?: boolean
  climberId?: string
  align?: "center" | "end"
}) {
  const [busy, setBusy] = useState(false)
  if (isPlaceholder(entry)) return null
  const gap = prev && !isPlaceholder(prev) ? Math.max(0, prev.wagered - entry.wagered) : null

  return (
    <div className={`mt-1 flex flex-wrap items-center gap-2 ${align === "center" ? "justify-center" : "justify-end"}`}>
      <TierBadge wagered={entry.wagered} />
      {climberId === entry.id && (
        <span className="rounded-full border border-orange-400/50 bg-orange-400/10 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-300">
          🔥 Climber
        </span>
      )}
      {showMovement && <MovementChip info={movement[entry.id]} />}
      {gap !== null && (
        <span className="text-[11px] text-white/60" title={`Wager needed to overtake ${maskUsername(prev!.username)}`}>
          ${usd(gap)} to pass #{prev!.rank}
        </span>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            await shareCard(entry.rank, range, currentStart)
          } finally {
            setBusy(false)
          }
        }}
        className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-white/70 transition hover:border-[#78FF00]/60 hover:text-[#78FF00] disabled:opacity-50"
        title="Share a card for this rank"
      >
        {busy ? "…" : "Share"}
      </button>
    </div>
  )
}

/* ---------- modern leaderboard row ---------- */

export function MetaRow({
  entry,
  prev,
  leaderWager,
  movement,
  range,
  currentStart,
  climberId,
  index,
}: {
  entry: LeaderboardEntry
  prev?: LeaderboardEntry
  leaderWager: number
  movement: Record<string, Move>
  range: Range
  currentStart: string
  climberId?: string
  index: number
}) {
  const [busy, setBusy] = useState(false)
  const placeholder = isPlaceholder(entry)
  const gap = !placeholder && prev && !isPlaceholder(prev) ? Math.max(0, prev.wagered - entry.wagered) : null
  const pct = leaderWager > 0 ? Math.max(2, Math.min(100, (entry.wagered / leaderWager) * 100)) : 0
  const paid = entry.prize > 0

  return (
    <div
      className={`group relative w-full max-w-[64rem] overflow-hidden rounded-2xl border bg-gradient-to-r from-white/[0.05] to-white/[0.01] px-3 py-3 transition duration-300 hover:-translate-y-0.5 hover:border-[#78FF00]/45 hover:from-[#78FF00]/[0.07] md:px-6 md:py-4 ${
        paid ? "border-[#78FF00]/25" : "border-white/10"
      } ${placeholder ? "opacity-50" : ""}`}
      style={{ animation: `fadeInUp 0.5s ease-out ${Math.min(index, 12) * 40}ms both` }}
    >
      {paid && <div className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-[#78FF00] to-[#4DB800]" />}

      <div className="flex items-center gap-2 md:gap-5">
        <div
          className={`w-6 shrink-0 text-center text-base font-black tabular-nums md:w-12 md:text-xl ${paid ? GREEN : "text-white/50"}`}
          style={font}
        >
          {entry.rank}
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold text-white md:text-lg" style={font}>
            {maskUsername(entry.username)}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 empty:hidden">
            {!placeholder && <TierBadge wagered={entry.wagered} />}
            {climberId === entry.id && (
              <span className="rounded-full border border-orange-400/50 bg-orange-400/10 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-300">
                🔥 Climber
              </span>
            )}
            {!placeholder && <MovementChip info={movement[entry.id]} />}
          </div>
          {gap !== null && (
            <div className="mt-0.5 text-[11px] text-white/45" title={`Wager needed to overtake ${maskUsername(prev!.username)}`}>
              ${usd(gap)} to pass #{prev!.rank}
            </div>
          )}
        </div>

        <div className="text-right">
          <div className="text-[10px] uppercase tracking-widest text-white/40">Wagered</div>
          <div className="text-sm font-bold tabular-nums text-white md:text-xl" style={font}>
            ${usd(entry.wagered)}
          </div>
        </div>

        <div className="hidden w-24 text-right sm:block">
          <div className="text-[10px] uppercase tracking-widest text-white/40">Prize</div>
          <div className={`text-base font-black tabular-nums md:text-xl ${paid ? "text-[#B8FF66]" : "text-white/25"}`} style={font}>
            {paid ? `$${entry.prize.toLocaleString()}` : "—"}
          </div>
        </div>

        {!placeholder && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await shareCard(entry.rank, range, currentStart)
              } finally {
                setBusy(false)
              }
            }}
            className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-white/60 transition hover:border-[#78FF00]/60 hover:text-[#78FF00] disabled:opacity-50"
            title="Share a card for this rank"
            aria-label={`Share rank ${entry.rank}`}
          >
            {busy ? "…" : "↗"}
          </button>
        )}
      </div>

      {paid && (
        <div className="mt-1 text-right text-xs font-bold text-[#B8FF66] sm:hidden" style={font}>
          Prize ${entry.prize.toLocaleString()}
        </div>
      )}

      {/* progress toward the leader's wager */}
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/[0.04]">
        <div
          className="h-full bg-gradient-to-r from-[#4DB800] to-[#78FF00] shadow-[0_0_10px_rgba(120,255,0,0.6)]"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

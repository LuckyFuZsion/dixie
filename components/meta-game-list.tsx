"use client"

import { useEffect, useState } from "react"
import { Crown, Share2 } from "lucide-react"
import { Russo_One } from "next/font/google"
import { maskUsername, type LeaderboardEntry } from "@/hooks/create-leaderboard-hook"
import {
  FIRST_MONTH,
  isPlaceholder,
  monthBounds,
  monthKey,
  monthLabel,
  monthsBetween,
  shareCard,
  tierFor,
  usd,
} from "@/components/meta-extras"
import { utcEndOfDayUnix, utcStartOfDayUnix } from "@/lib/leaderboard-dates"

type Move = { delta: number; isNew: boolean }
type Range = { startAt: string; endAt: string }

const font = { fontFamily: "var(--font-future)" } as const

/** Chunky gamer-tag display face for player names and avatar initials. */
const tag = Russo_One({ weight: "400", subsets: ["latin"] })

/** Stable per-player hue (green to teal) so every avatar is unique but on-brand. */
function hueFor(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return 85 + (h % 80)
}

/** Glossy orb avatar: unique gradient per player, tier-coloured ring. */
function Avatar({ name, ring, placeholder, title }: { name: string; ring: string; placeholder?: boolean; title?: string }) {
  const h = hueFor(name)
  return (
    <div
      title={title}
      aria-hidden
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] text-lg text-white md:h-[3.25rem] md:w-[3.25rem] md:text-xl ${ring} ${tag.className}`}
      style={{
        background: placeholder
          ? "linear-gradient(160deg, #2a2f27, #121510)"
          : `radial-gradient(circle at 30% 25%, hsl(${h} 95% 62%), hsl(${h + 20} 90% 30%) 62%, hsl(${h + 30} 90% 14%))`,
        boxShadow: "inset 0 -5px 9px rgba(0,0,0,0.45), inset 0 3px 6px rgba(255,255,255,0.35)",
        textShadow: "0 2px 3px rgba(0,0,0,0.65)",
      }}
    >
      {placeholder ? "?" : name.charAt(0).toUpperCase()}
    </div>
  )
}

/** Colour recipe per rank group. Bright pills for the podium places, dark glass for the rest. */
function look(rank: number, placeholder: boolean) {
  if (placeholder) {
    return {
      row: "border border-white/10 bg-white/[0.03] text-white/50",
      rank: "text-white/30",
      wager: "bg-white/5 text-white/30",
      prize: "bg-white/5 text-white/30",
      sub: "text-white/30",
    }
  }
  if (rank === 1)
    return {
      row: "bg-gradient-to-b from-[#B8FF66] to-[#78FF00] text-[#0a1405] shadow-[0_5px_0_#4DB800,0_0_28px_rgba(120,255,0,0.4)]",
      rank: "text-[#0a1405]",
      wager: "bg-[#0a1405]/85 text-[#78FF00]",
      prize: "bg-[#0a1405] text-[#78FF00]",
      sub: "text-[#0a1405]/70",
    }
  if (rank === 2)
    return {
      row: "bg-gradient-to-b from-[#D8FFA0] to-[#A6F04A] text-[#0a1405] shadow-[0_5px_0_#6fae20]",
      rank: "text-[#0a1405]",
      wager: "bg-[#0a1405]/85 text-[#B8FF66]",
      prize: "bg-[#0a1405] text-[#B8FF66]",
      sub: "text-[#0a1405]/70",
    }
  if (rank === 3)
    return {
      row: "bg-gradient-to-b from-[#58C70A] to-[#3a9a00] text-white shadow-[0_5px_0_#226600]",
      rank: "text-white",
      wager: "bg-[#0a1405]/80 text-[#78FF00]",
      prize: "bg-[#0a1405] text-[#78FF00]",
      sub: "text-white/80",
    }
  return {
    row: "border border-[#78FF00]/25 bg-gradient-to-b from-[#14260b] to-[#0d1a08] text-white shadow-[0_5px_0_#050a03]",
    rank: "text-[#78FF00]",
    wager: "border border-[#78FF00]/30 bg-[#78FF00]/10 text-[#B8FF66]",
    prize: "bg-[#78FF00]/15 text-[#78FF00]",
    sub: "text-white/50",
  }
}

const RING: Record<string, string> = {
  Diamond: "border-cyan-300",
  Gold: "border-yellow-400",
  Silver: "border-slate-300",
  Bronze: "border-orange-400",
}

/** Small dark capsule used for movement / climber so it stays readable on bright and dark rows alike. */
function Capsule({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className="inline-flex items-center rounded-full bg-[#0a1405]/85 px-2 py-0.5 text-[11px] font-bold leading-none"
    >
      {children}
    </span>
  )
}

function Row({
  entry,
  prev,
  movement,
  range,
  currentStart,
  climberId,
  index,
}: {
  entry: LeaderboardEntry
  prev?: LeaderboardEntry
  movement: Record<string, Move>
  range: Range
  currentStart: string
  climberId?: string
  index: number
}) {
  const [busy, setBusy] = useState(false)
  const placeholder = isPlaceholder(entry)
  const c = look(entry.rank, placeholder)
  const top = entry.rank <= 3 && !placeholder
  const tier = placeholder ? null : tierFor(entry.wagered)
  const move = placeholder ? undefined : movement[entry.id]
  const gap = !placeholder && prev && !isPlaceholder(prev) ? Math.max(0, prev.wagered - entry.wagered) : null
  const paid = entry.prize > 0

  const share = async () => {
    setBusy(true)
    try {
      await shareCard(entry.rank, range, currentStart)
    } finally {
      setBusy(false)
    }
  }

  const wagerPill = (
    <div className={`inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 ${c.wager}`}>
      <span
        className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-black text-[#7a5200]"
        style={{ background: "radial-gradient(circle at 35% 30%, #FFF3A0, #F2B91E 70%)" }}
        aria-hidden
      >
        $
      </span>
      <span className="text-sm font-extrabold tabular-nums md:text-base" style={font}>
        {usd(entry.wagered)}
      </span>
    </div>
  )

  return (
    <li
      className={`grid items-center gap-x-3 rounded-3xl px-3 py-3 md:gap-x-5 md:px-5 ${top ? "md:py-4" : "md:py-3.5"} grid-cols-[2rem_2.75rem_minmax(0,1fr)] md:grid-cols-[3rem_3.25rem_minmax(0,1fr)_11rem_6rem_2.25rem] ${c.row}`}
      style={{ animation: `fadeInUp 0.5s ease-out ${Math.min(index, 12) * 40}ms both` }}
    >
      {/* 1 — rank */}
      <div className={`flex justify-center ${c.rank}`} style={font}>
        {entry.rank === 1 && !placeholder ? (
          <Crown className="h-6 w-6 md:h-7 md:w-7" strokeWidth={2.25} aria-label="1st place" />
        ) : (
          <span className="text-xl font-black tabular-nums md:text-2xl">{entry.rank}</span>
        )}
      </div>

      {/* 2 — avatar */}
      <Avatar
        name={entry.username}
        placeholder={placeholder}
        ring={tier ? RING[tier.name] : "border-white/20"}
        title={tier ? `${tier.name} tier` : undefined}
      />

      {/* 3 — name + details (own column, never shares a line with the numbers) */}
      <div className="min-w-0">
        <div
          className={`truncate text-lg uppercase tracking-[0.08em] md:text-xl ${tag.className} ${
            !placeholder && entry.rank > 3 ? "[text-shadow:0_0_14px_rgba(120,255,0,0.4)]" : ""
          }`}
        >
          {placeholder ? "Awaiting player" : maskUsername(entry.username)}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 md:hidden">
          {wagerPill}
          {paid && (
            <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${c.prize}`} style={font}>
              ${entry.prize.toLocaleString()}
            </span>
          )}
        </div>
        {!placeholder && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {move?.isNew && (
              <Capsule>
                <span className="text-[#78FF00]">NEW</span>
              </Capsule>
            )}
            {move && !move.isNew && move.delta > 0 && (
              <Capsule title="Places gained">
                <span className="text-emerald-400">▲ {move.delta}</span>
              </Capsule>
            )}
            {move && !move.isNew && move.delta < 0 && (
              <Capsule title="Places lost">
                <span className="text-red-400">▼ {Math.abs(move.delta)}</span>
              </Capsule>
            )}
            {climberId === entry.id && (
              <Capsule>
                <span className="text-orange-300">Climber</span>
              </Capsule>
            )}
            {gap !== null && (
              <span className={`text-[11px] ${c.sub}`} title="Wager needed to overtake the player above">
                ${usd(gap)} to pass #{prev!.rank}
              </span>
            )}
            <button
              type="button"
              onClick={share}
              disabled={busy}
              className={`inline-flex items-center gap-1 text-[11px] underline-offset-2 hover:underline md:hidden ${c.sub}`}
              aria-label={`Share rank ${entry.rank}`}
            >
              <Share2 className="h-3 w-3" /> Share
            </button>
          </div>
        )}
      </div>

      {/* 4 — wager (desktop column; on mobile it lives under the name instead) */}
      <div className="hidden justify-end md:flex">{wagerPill}</div>

      {/* 5 — prize (desktop only; always reserves its column so wagers line up) */}
      <div className="hidden justify-end md:flex">
        {paid && (
          <span className={`rounded-full px-3.5 py-1.5 text-sm font-extrabold tabular-nums ${c.prize}`} style={font}>
            ${entry.prize.toLocaleString()}
          </span>
        )}
      </div>

      {/* 6 — share (desktop) */}
      <div className="hidden justify-end md:flex">
        {!placeholder && (
          <button
            type="button"
            onClick={share}
            disabled={busy}
            className={`flex h-9 w-9 items-center justify-center rounded-full bg-[#0a1405]/70 text-[#78FF00] transition hover:bg-[#0a1405] disabled:opacity-50`}
            title="Share a card for this rank"
            aria-label={`Share rank ${entry.rank}`}
          >
            <Share2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </li>
  )
}

export default function MetaGameList({
  entries,
  movement,
  range,
  currentStart,
  climberId,
}: {
  entries: LeaderboardEntry[]
  movement: Record<string, Move>
  range: Range
  currentStart: string
  climberId?: string
}) {
  return (
    <div className="relative mx-auto mt-4 w-full max-w-3xl rounded-[2rem] border-2 border-[#78FF00]/70 bg-gradient-to-b from-[#0c1807] to-[#050a03] px-3 pb-8 pt-14 shadow-[0_0_40px_rgba(120,255,0,0.18)] md:px-8">
      <div
        className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-gradient-to-b from-[#B8FF66] via-[#78FF00] to-[#4DB800] px-8 py-2.5 text-lg font-black tracking-[0.2em] text-[#0a1405] shadow-[0_4px_0_#2f7d00] md:px-12 md:text-xl"
        style={font}
      >
        LEADERBOARD
      </div>
      <ol className="flex flex-col gap-4 md:gap-[1.125rem]">
        {entries.map((e, i) => (
          <Row
            key={e.id}
            entry={e}
            prev={i > 0 ? entries[i - 1] : undefined}
            movement={movement}
            range={range}
            currentStart={currentStart}
            climberId={climberId}
            index={i}
          />
        ))}
      </ol>
    </div>
  )
}

/* ---------- Hall of Fame: last month's top 3, same framed game style ---------- */

type Winner = { username: string; wagered: number }

export function HallOfFame({ currentStart }: { currentStart: string }) {
  const [result, setResult] = useState<{ ym: string; top: Winner[] } | null>(null)

  useEffect(() => {
    if (!currentStart) return
    const current = monthKey(currentStart)
    const ym = monthsBetween(FIRST_MONTH, current).filter((m) => m < current).reverse()[0] // last month only
    if (!ym) return
    let cancelled = false
    const { start, end } = monthBounds(ym)
    fetch(`/api/meta/leaderboard?from=${utcStartOfDayUnix(start)}&to=${utcEndOfDayUnix(end)}`)
      .then((res) => (res.ok ? (res.json() as Promise<Winner[]>) : []))
      .then((data) => !cancelled && data.length > 0 && setResult({ ym, top: data.slice(0, 3) }))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [currentStart])

  if (!result) return null

  return (
    <div className="relative mx-auto mb-4 mt-6 w-full max-w-3xl rounded-[2rem] border-2 border-[#78FF00]/70 bg-gradient-to-b from-[#0c1807] to-[#050a03] px-3 pb-8 pt-14 shadow-[0_0_40px_rgba(120,255,0,0.18)] md:px-8">
      <div
        className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-gradient-to-b from-[#B8FF66] via-[#78FF00] to-[#4DB800] px-8 py-2.5 text-lg font-black tracking-[0.2em] text-[#0a1405] shadow-[0_4px_0_#2f7d00] md:px-12 md:text-xl"
        style={font}
      >
        HALL OF FAME
      </div>
      <p className="mb-6 text-center text-xs uppercase tracking-[0.2em] text-white/50">
        {monthLabel(result.ym)} · top 3 by wager
      </p>
      <ol className="flex flex-col gap-4 md:gap-[1.125rem]">
        {result.top.map((w, i) => {
          const rank = i + 1
          const c = look(rank, false)
          const tier = tierFor(w.wagered)
          const pill = (
            <div className={`inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 ${c.wager}`}>
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-black text-[#7a5200]"
                style={{ background: "radial-gradient(circle at 35% 30%, #FFF3A0, #F2B91E 70%)" }}
                aria-hidden
              >
                $
              </span>
              <span className="text-sm font-extrabold tabular-nums md:text-base" style={font}>
                {usd(w.wagered)}
              </span>
            </div>
          )
          return (
            <li
              key={rank}
              className={`grid grid-cols-[2rem_2.75rem_minmax(0,1fr)] items-center gap-x-3 rounded-3xl px-3 py-3 md:grid-cols-[3rem_3.25rem_minmax(0,1fr)_auto] md:gap-x-5 md:px-5 md:py-4 ${c.row}`}
            >
              <div className={`flex justify-center ${c.rank}`} style={font}>
                {rank === 1 ? (
                  <Crown className="h-6 w-6 md:h-7 md:w-7" strokeWidth={2.25} aria-label="1st place" />
                ) : (
                  <span className="text-xl font-black tabular-nums md:text-2xl">{rank}</span>
                )}
              </div>
              <Avatar name={w.username} ring={tier ? RING[tier.name] : "border-white/20"} />
              <div className="min-w-0">
                <div className={`truncate text-lg uppercase tracking-[0.08em] md:text-xl ${tag.className}`}>
                  {maskUsername(w.username)}
                </div>
                <div className="mt-2 md:hidden">{pill}</div>
              </div>
              <div className="hidden justify-end md:flex">{pill}</div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

"use client"

import { useEffect, useState } from "react"
import { Coins, Flame, Users } from "lucide-react"
import type { LeaderboardEntry } from "@/hooks/create-leaderboard-hook"
import { maskUsername } from "@/hooks/create-leaderboard-hook"
import { isPlaceholder, monthBounds, monthKey, monthLabel, monthsBetween, FIRST_MONTH, usd } from "@/components/meta-extras"
import { getMetaStreamerVariant, sumPrizePool } from "@/lib/leaderboard-variants"

const font = { fontFamily: "var(--font-future)" } as const
const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`)

type TimeLeft = { days: number; hours: number; minutes: number; seconds: number }
type Range = { startAt: string; endAt: string; fromUnix?: number; toUnix?: number }

/* ---------- month toggle: live month + last month, as a compact segmented control ---------- */

function MonthToggle({ range, currentStart }: { range: Range; currentStart: string }) {
  if (!range.startAt) return null
  const current = monthKey(currentStart)
  const months = monthsBetween(FIRST_MONTH, current).reverse().slice(0, 2)
  if (months.length < 2) return null
  const viewing = monthKey(range.startAt)

  return (
    <div className="inline-flex rounded-full border border-white/10 bg-black/40 p-1" role="group" aria-label="Choose month">
      {months.map((ym) => {
        const isCurrent = ym === current
        const { start, end } = monthBounds(ym)
        const active = ym === viewing
        return (
          <a
            key={ym}
            href={isCurrent ? "/meta" : `/meta?start=${start}&end=${end}`}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
              active ? "bg-[#78FF00] text-[#0a1405]" : "text-white/60 hover:text-white"
            }`}
            style={font}
          >
            {monthLabel(ym).split(" ")[0]}
            {isCurrent ? " · live" : ""}
          </a>
        )
      })}
    </div>
  )
}

/* ---------- countdown unit ---------- */

function Unit({ value, label, glow }: { value: number; label: string; glow?: boolean }) {
  return (
    <div className="flex min-w-[3.75rem] flex-col items-center rounded-2xl border border-white/10 bg-black/40 px-3 py-2.5 md:min-w-[4.5rem]">
      <span
        className="text-2xl font-black tabular-nums text-[#78FF00] md:text-4xl"
        style={{ ...font, textShadow: glow ? "0 0 16px rgba(120,255,0,0.7)" : undefined }}
      >
        {String(value).padStart(2, "0")}
      </span>
      <span className="mt-0.5 text-[10px] uppercase tracking-[0.2em] text-white/50">{label}</span>
    </div>
  )
}

/* ---------- hero ---------- */

export function MetaHero({
  poolLabel,
  timeLeft,
  range,
  ended,
  currentStart,
  formatCalendarDate,
}: {
  poolLabel: string
  timeLeft: TimeLeft
  range: Range
  ended: boolean
  currentStart: string
  formatCalendarDate: (iso: string) => string
}) {
  const prizeMap = getMetaStreamerVariant().prizeMap
  const pool = sumPrizePool(prizeMap)
  const places = Object.keys(prizeMap)
    .map(Number)
    .filter((r) => prizeMap[r] > 0)
    .sort((a, b) => a - b)

  // How far through the race we are (client-only, so it doesn't cause a hydration mismatch)
  const [pct, setPct] = useState(0)
  useEffect(() => {
    if (!range.fromUnix || !range.toUnix) return
    const calc = () => {
      const now = Date.now() / 1000
      setPct(Math.max(0, Math.min(100, ((now - range.fromUnix!) / (range.toUnix! - range.fromUnix!)) * 100)))
    }
    calc()
    const id = setInterval(calc, 60000)
    return () => clearInterval(id)
  }, [range.fromUnix, range.toUnix])

  return (
    <section className="relative mx-auto mb-8 w-full max-w-3xl overflow-hidden rounded-[2rem] border border-[#78FF00]/30 bg-gradient-to-b from-[#10210a] via-[#08110500] to-[#050a03] bg-[#060c04] px-5 py-7 text-center shadow-[0_0_50px_rgba(120,255,0,0.12)] md:px-10 md:py-9">
      <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#78FF00]/80 to-transparent" />

      <div className="mb-6 flex flex-col items-center justify-between gap-4 md:flex-row">
        <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#78FF00]/80" style={font}>
          Streaming Shack · Metaspins
        </div>
        <MonthToggle range={range} currentStart={currentStart} />
      </div>

      <h1 className="sr-only">Streaming Shack {poolLabel} Wager Race</h1>
      <div
        className="text-6xl font-black leading-none text-white md:text-8xl"
        style={{ ...font, textShadow: "0 0 32px rgba(120,255,0,0.5)" }}
      >
        ${pool.toLocaleString()}
      </div>
      <div className="mt-3 text-sm font-bold uppercase tracking-[0.3em] text-[#78FF00]" style={font}>
        Wager race prize pool
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {places.map((r) => (
          <span
            key={r}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              r === 1 ? "bg-[#78FF00] text-[#0a1405]" : "border border-white/10 bg-white/[0.04] text-white/80"
            }`}
            style={font}
          >
            {ordinal(r)} <span className={r === 1 ? "" : "text-[#B8FF66]"}>${prizeMap[r].toLocaleString()}</span>
          </span>
        ))}
      </div>

      <div className="mx-auto my-7 h-px w-2/3 bg-gradient-to-r from-transparent via-white/15 to-transparent" />

      {ended ? (
        <div className="text-lg font-bold uppercase tracking-[0.25em] text-white/80" style={font}>
          Race ended
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 md:gap-3">
          <Unit value={timeLeft.days} label="days" />
          <Unit value={timeLeft.hours} label="hrs" />
          <Unit value={timeLeft.minutes} label="min" />
          <Unit value={timeLeft.seconds} label="sec" glow />
        </div>
      )}

      {range.startAt && range.endAt && (
        <div className="mx-auto mt-6 max-w-md">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#4DB800] to-[#78FF00] shadow-[0_0_10px_rgba(120,255,0,0.6)] transition-[width] duration-700"
              style={{ width: `${ended ? 100 : pct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-white/50">
            <span>{formatCalendarDate(range.startAt)}</span>
            <span>{ended ? "Complete" : `${Math.round(pct)}% complete`}</span>
            <span>{formatCalendarDate(range.endAt)}</span>
          </div>
        </div>
      )}

      <p className="mt-6 text-xs text-white/45">Updates every 15 minutes · No originals can be used at 1.01x for wagering</p>
    </section>
  )
}

/* ---------- stat chips ---------- */

function useCountUp(target: number) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (target <= 0) {
      setV(0)
      return
    }
    const start = performance.now()
    const from = 0
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 900)
      setV(from + (target - from) * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return v
}

function Chip({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.04] py-2 pl-2 pr-5">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#78FF00]/15 text-[#78FF00]">{icon}</span>
      <div className="text-left leading-tight">
        <div className="text-[10px] uppercase tracking-[0.2em] text-white/45">{label}</div>
        <div className="text-base font-extrabold tabular-nums text-white md:text-lg" style={font}>
          {children}
        </div>
      </div>
    </div>
  )
}

export function StatChips({ entries }: { entries: LeaderboardEntry[] }) {
  const real = entries.filter((e) => !isPlaceholder(e))
  const total = real.reduce((s, e) => s + e.wagered, 0)
  const animatedTotal = useCountUp(total)
  return (
    <div className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center justify-center gap-3">
      <Chip icon={<Coins className="h-4 w-4" />} label="Total wagered">
        ${usd(animatedTotal)}
      </Chip>
      <Chip icon={<Users className="h-4 w-4" />} label="Racers">
        {real.length}
      </Chip>
      {real[0] && (
        <Chip icon={<Flame className="h-4 w-4" />} label="Leader">
          {maskUsername(real[0].username)}
        </Chip>
      )}
    </div>
  )
}

/* ---------- slim climber line ---------- */

export function ClimberLine({ climber }: { climber: { entry: LeaderboardEntry; delta: number } | null }) {
  if (!climber) return null
  return (
    <p className="mx-auto mb-8 max-w-md text-center text-xs text-orange-200/90">
      <Flame className="mr-1 inline h-3.5 w-3.5 text-orange-300" />
      Biggest climber <span className="font-bold text-orange-200">{maskUsername(climber.entry.username)}</span>{" "}
      <span className="font-bold text-emerald-400">▲{climber.delta}</span> since your last visit
    </p>
  )
}

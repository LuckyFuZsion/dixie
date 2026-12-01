"use client"

import LeaderboardPanel from "@/components/leaderboard-panel"
import { useBiggestClimber, useRankMovement } from "@/components/meta-extras"
import MetaGameList, { HallOfFame } from "@/components/meta-game-list"
import { ClimberLine, MetaHero, StatChips } from "@/components/meta-hero"
import { useMetaLeaderboard } from "@/hooks/use-meta-leaderboard"
import { formatPoolLabel, getMetaStreamerVariant, getSnapshotVariant } from "@/lib/leaderboard-variants"

/** Start of the live (env-configured) race, independent of any ?start= month override in the URL. */
const LIVE_START = process.env.NEXT_PUBLIC_METASPINS_FROM_DATE || getMetaStreamerVariant().defaultStartDate

export default function MetaLeaderboard() {
  const hook = useMetaLeaderboard()
  const meta = getSnapshotVariant("meta")
  const poolLabel = formatPoolLabel(meta.prizePoolTotal)
  const movement = useRankMovement(hook.leaderboardData, hook.range)
  const climber = useBiggestClimber(hook.leaderboardData, movement)
  const ended = hook.endTimeMs > 0 && hook.endTimeMs < Date.now()

  return (
    <LeaderboardPanel
      branding={{
        theme: "meta",
        title: `Streaming Shack ${poolLabel} Wager Race`,
        subtitle: "Metaspins streamer leaderboard",
        note: "Note: No originals can be used at 1.01x for wagering",
      }}
      {...hook}
      renderHeader={() => (
        <MetaHero
          poolLabel={poolLabel}
          timeLeft={hook.timeLeft}
          range={hook.range}
          ended={ended}
          currentStart={LIVE_START}
          formatCalendarDate={hook.formatCalendarDate}
        />
      )}
      topSlot={
        <>
          <StatChips entries={hook.leaderboardData} />
          <ClimberLine climber={climber} />
        </>
      }
      renderList={(all) => (
        <MetaGameList
          entries={all}
          movement={movement}
          range={hook.range}
          currentStart={LIVE_START}
          climberId={climber?.entry.id}
        />
      )}
      bottomSlot={<HallOfFame currentStart={LIVE_START} />}
    />
  )
}

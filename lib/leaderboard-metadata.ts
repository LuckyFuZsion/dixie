import type { Metadata } from "next"
import {
  resolveLeaderboardRange,
  resolveVariantRange,
  type LeaderboardRange,
} from "@/lib/leaderboard-dates"
import {
  BITFORTUNE_STREAMER_VARIANT,
  formatPoolLabel,
  getDalerVariant,
  getMetaStreamerVariant,
  getSnapshotVariant,
  prizeForRank,
  type SnapshotVariantId,
} from "@/lib/leaderboard-variants"

/** Bump when OG assets change so social crawlers fetch fresh previews. */
const OG_IMAGE_CACHE_VERSION = "15"

const OG_SITE_NAMES: Record<SnapshotVariantId, string> = {
  bombastic: "Streaming Shack and Diamond Dixie",
  bitfortune: "Streaming Shack",
  meta: "Streaming Shack",
  daler: "Streaming Shack",
}

const OG_IMAGES: Record<SnapshotVariantId, { path: string; alt: string }> = {
  bombastic: {
    path: "/og-image.png",
    alt: "Streaming Shack and Diamond Dixie 3K Wager Race — Bombastic promotional banner",
  },
  bitfortune: {
    path: "/images/og-bitfortune.png",
    alt: "Streaming Shack 5K Wager Race — BitFortune promotional banner",
  },
  meta: {
    path: "/metaspins-race-og.jpg",
    alt: "Streaming Shack Metaspins Wager Race — promotional banner",
  },
  daler: {
    path: "/daler-og.png",
    alt: "Streaming Shack 2K Daler Wager Race — promotional banner",
  },
}

function ogImageUrl(path: string): string {
  return `${path}?v=${OG_IMAGE_CACHE_VERSION}`
}

/** Same date resolution the live leaderboards use (server env via variant config). */
export function resolveRangeForVariant(variantId: SnapshotVariantId): LeaderboardRange {
  if (variantId === "bombastic") {
    return resolveLeaderboardRange()
  }
  if (variantId === "meta") {
    return resolveVariantRange(getMetaStreamerVariant())
  }
  if (variantId === "daler") {
    return resolveVariantRange(getDalerVariant())
  }
  return resolveVariantRange(BITFORTUNE_STREAMER_VARIANT)
}

function formatDisplayDate(iso: string): string {
  const d = new Date(iso + "T12:00:00Z")
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
}

function ordinalLabel(rank: number): string {
  if (rank === 1) return "1st"
  if (rank === 2) return "2nd"
  if (rank === 3) return "3rd"
  return `${rank}th`
}

function formatPrizeBreakdown(prizeMap: Record<number, number>): string {
  return Object.keys(prizeMap)
    .map(Number)
    .sort((a, b) => a - b)
    .map((rank) => `${ordinalLabel(rank)} $${prizeForRank(prizeMap, rank).toLocaleString()}`)
    .join(", ")
}

type SocialMetadataOptions = {
  titlePrefix?: string
  descriptionLead?: string
}

export function buildLeaderboardSocialMetadata(
  variantId: SnapshotVariantId,
  options?: SocialMetadataOptions
): Pick<Metadata, "title" | "description" | "openGraph" | "twitter"> {
  const variant = getSnapshotVariant(variantId)
  const range = resolveRangeForVariant(variantId)
  const start = formatDisplayDate(range.startAt)
  const end = formatDisplayDate(range.endAt)
  const prizes = formatPrizeBreakdown(variant.prizeMap)
  const brand =
    variantId === "meta"
      ? "Metaspins"
      : variantId === "daler"
        ? "Daler"
        : variantId === "bitfortune"
          ? "BitFortune"
          : "Bombastic"
  const poolLabel = formatPoolLabel(variant.prizePoolTotal)

  const baseTitle = options?.titlePrefix ? `${options.titlePrefix} · ${variant.title}` : variant.title
  const title =
    variantId === "meta" || variantId === "daler" ? `${baseTitle} · ${start} – ${end}` : baseTitle

  const raceDetails = `${brand} ${poolLabel} Wager Race · ${start} – ${end} · $${variant.prizePoolTotal.toLocaleString()} prize pool (${prizes})`
  const description = options?.descriptionLead
    ? `${options.descriptionLead} ${raceDetails} Leaderboard updates every 15 minutes.`
    : `${raceDetails}. Leaderboard updates every 15 minutes.`

  const ogImage = OG_IMAGES[variantId]
  const imageUrl = ogImageUrl(ogImage.path)
  const ogAlt =
    variantId === "meta" || variantId === "daler" ? `${variant.title} · ${start} – ${end}` : ogImage.alt

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      siteName: OG_SITE_NAMES[variantId],
      images: [{ url: imageUrl, alt: ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  }
}

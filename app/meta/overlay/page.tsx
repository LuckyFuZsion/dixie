import type { Metadata } from "next"
import OverlayClient from "./overlay-client"

export const metadata: Metadata = {
  title: "Streaming Shack Metaspins Overlay",
  robots: { index: false, follow: false },
}

/**
 * OBS browser-source overlay: /meta/overlay?count=5
 * Optional: &start=YYYY-MM-DD&end=YYYY-MM-DD to show a specific month.
 * This page is static; it reads its options from the URL in the browser and polls a
 * CDN-cached feed (/api/meta/overlay) every 5 minutes.
 */
export default function MetaOverlayPage() {
  return <OverlayClient />
}

/**
 * Modern animated background for /meta: drifting aurora glows, a soft fading grid,
 * rising particles and a vignette. Pure CSS (transform/opacity only), no canvas, no JS.
 */

// Deterministic "random" so server and client render identical markup.
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

const PARTICLES = Array.from({ length: 22 }, (_, i) => ({
  left: `${Math.round(rnd(i, 1) * 100)}%`,
  size: 2 + Math.round(rnd(i, 2) * 2),
  dur: 16 + Math.round(rnd(i, 3) * 18),
  delay: -Math.round(rnd(i, 4) * 30),
  drift: Math.round((rnd(i, 5) - 0.5) * 80),
  op: Number((0.25 + rnd(i, 6) * 0.45).toFixed(2)),
}))

const css = `
.mb-aurora{position:absolute;border-radius:9999px;will-change:transform}
@keyframes mb-a{0%{transform:translate3d(-6vw,-4vh,0) scale(1)}100%{transform:translate3d(10vw,8vh,0) scale(1.18)}}
@keyframes mb-b{0%{transform:translate3d(6vw,4vh,0) scale(1.1)}100%{transform:translate3d(-9vw,-6vh,0) scale(0.92)}}
@keyframes mb-c{0%{transform:translate3d(-8vw,0,0) scale(0.95)}100%{transform:translate3d(8vw,-5vh,0) scale(1.12)}}
@keyframes mb-grid{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,56px,0)}}
@keyframes mb-rise{0%{transform:translate3d(0,0,0);opacity:0}12%{opacity:var(--op)}88%{opacity:var(--op)}100%{transform:translate3d(var(--dx),-115vh,0);opacity:0}}
@keyframes mb-sweep{0%{transform:translate3d(-60vw,0,0) skewX(-18deg)}100%{transform:translate3d(160vw,0,0) skewX(-18deg)}}
@media (prefers-reduced-motion: reduce){.mb-anim{animation:none !important}}
`

export default function MetaBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#030603]">
      <style>{css}</style>

      {/* aurora glows */}
      <div
        className="mb-aurora mb-anim"
        style={{
          left: "-15vw",
          top: "-20vh",
          width: "75vw",
          height: "75vw",
          background: "radial-gradient(closest-side, rgba(120,255,0,0.26), rgba(120,255,0,0.08) 55%, transparent)",
          animation: "mb-a 26s ease-in-out infinite alternate",
        }}
      />
      <div
        className="mb-aurora mb-anim"
        style={{
          right: "-20vw",
          top: "15vh",
          width: "65vw",
          height: "65vw",
          background: "radial-gradient(closest-side, rgba(45,255,150,0.18), rgba(45,255,150,0.05) 55%, transparent)",
          animation: "mb-b 32s ease-in-out infinite alternate",
        }}
      />
      <div
        className="mb-aurora mb-anim"
        style={{
          left: "10vw",
          bottom: "-35vh",
          width: "85vw",
          height: "70vw",
          background: "radial-gradient(closest-side, rgba(77,184,0,0.22), rgba(77,184,0,0.06) 55%, transparent)",
          animation: "mb-c 38s ease-in-out infinite alternate",
        }}
      />

      {/* fading grid */}
      <div
        className="absolute inset-0"
        style={{
          WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 25%, #000 0%, transparent 75%)",
          maskImage: "radial-gradient(ellipse 80% 60% at 50% 25%, #000 0%, transparent 75%)",
        }}
      >
        <div
          className="mb-anim absolute inset-x-0 -top-14 bottom-0"
          style={{
            backgroundImage:
              "linear-gradient(rgba(120,255,0,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(120,255,0,0.09) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            animation: "mb-grid 9s linear infinite",
          }}
        />
      </div>

      {/* slow light sweep */}
      <div
        className="mb-anim absolute inset-y-0 left-0 w-[28vw]"
        style={{
          background: "linear-gradient(90deg, transparent, rgba(184,255,102,0.05), transparent)",
          animation: "mb-sweep 22s linear infinite",
        }}
      />

      {/* rising particles */}
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="mb-anim absolute bottom-0 rounded-full bg-[#B8FF66]"
          style={
            {
              left: p.left,
              width: p.size,
              height: p.size,
              boxShadow: "0 0 8px rgba(120,255,0,0.8)",
              "--op": p.op,
              "--dx": `${p.drift}px`,
              animation: `mb-rise ${p.dur}s linear ${p.delay}s infinite`,
            } as React.CSSProperties
          }
        />
      ))}

      {/* vignette keeps the content area calm */}
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(ellipse at 50% 40%, transparent 35%, rgba(0,0,0,0.7) 100%)" }}
      />
    </div>
  )
}

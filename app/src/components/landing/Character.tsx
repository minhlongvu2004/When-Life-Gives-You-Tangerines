// The tangerine character for the Engine landing: a face whose mood shows how long the savings last.

import type { Mood } from "@/lib/landing";

const INK = "#4A1F0C";

/** Gradients the characters and machine use. Render once inside the scene's <svg>. */
export function LandingDefs() {
  return (
    <defs>
      <radialGradient id="ld-peel" cx="36%" cy="30%" r="80%">
        <stop offset="0" stopColor="#FFB46E" />
        <stop offset=".55" stopColor="#F7822F" />
        <stop offset="1" stopColor="#D9540B" />
      </radialGradient>
      <linearGradient id="ld-leaf" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#6CC070" />
        <stop offset="1" stopColor="#2F8A3E" />
      </linearGradient>
      <radialGradient id="ld-rot" cx="62%" cy="62%" r="70%">
        <stop offset="0" stopColor="#7A6A2E" stopOpacity=".8" />
        <stop offset="1" stopColor="#7A6A2E" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

const DIMPLES: [number, number][] = [[-0.5, -0.1], [0.45, 0.3], [-0.2, 0.55], [0.55, -0.35], [0.1, -0.62], [-0.62, 0.35], [0.25, 0.05]];

function Flies({ r }: { r: number }) {
  return (
    <>
      {([[r * 0.62, -r * 0.92, r * 0.3, "0s", "1.2s"], [-r * 0.72, -r * 0.62, r * 0.24, "-.5s", "1.6s"]] as const).map(([x, y, o, delay, dur], i) => (
        <g key={i} transform={`translate(${x},${y})`}>
          <g className="ld-orbit" style={{ animationDelay: delay, animationDuration: dur }}>
            <g transform={`translate(${o},0)`}>
              <ellipse cx={-2.4} cy={-3.2} rx={3.4} ry={2.1} fill="#fff" opacity={0.9} stroke="#aaa" strokeWidth={0.5} />
              <ellipse cx={2.4} cy={-3.2} rx={3.4} ry={2.1} fill="#fff" opacity={0.9} stroke="#aaa" strokeWidth={0.5} />
              <ellipse rx={3.2} ry={2.6} fill="#2A211C" />
            </g>
          </g>
        </g>
      ))}
    </>
  );
}

/** A tangerine of radius `r`, centred on 0,0. `look` nudges the eyes (-1..1 each way). */
export function Character({ r, mood, look = [0, 0] }: { r: number; mood: Mood; look?: [number, number] }) {
  const rot = mood === "rotten";
  const er = r * 0.085, ex = r * 0.3, ey = -r * 0.04, sw = r * 0.045, my = r * 0.24;
  const stroke = { stroke: INK, strokeWidth: sw, strokeLinecap: "round" as const, fill: "none" };
  const worried = mood === "worried" || mood === "panic";
  const by = mood === "panic" ? -r * 0.3 : -r * 0.24;
  return (
    <g>
      <ellipse rx={r} ry={r * 0.93} fill="url(#ld-peel)" />
      {DIMPLES.map(([x, y], i) => (
        <circle key={i} cx={x * r} cy={y * r} r={r * 0.022} fill="#B9450A" opacity={0.22} />
      ))}
      {rot && (
        <>
          <ellipse cx={r * 0.1} cy={r * 0.12} rx={r * 0.85} ry={r * 0.78} fill="url(#ld-rot)" />
          <circle cx={r * 0.5} cy={r * 0.38} r={r * 0.13} fill="#6B5A2A" opacity={0.55} />
          <circle cx={-r * 0.55} cy={r * 0.5} r={r * 0.08} fill="#6B5A2A" opacity={0.5} />
          <circle cx={r * 0.28} cy={r * 0.66} r={r * 0.06} fill="#6B5A2A" opacity={0.5} />
        </>
      )}
      <ellipse cx={-r * 0.38} cy={-r * 0.44} rx={r * 0.3} ry={r * 0.16} transform={`rotate(-28 ${-r * 0.38} ${-r * 0.44})`} fill="#fff" opacity={0.42} />
      <path d={`M0,${-r * 0.9} q${-r * 0.02},${-r * 0.1} ${r * 0.04},${-r * 0.16}`} stroke="#6B4A2A" strokeWidth={r * 0.06} strokeLinecap="round" fill="none" />
      <path
        d={`M${r * 0.03},${-r * 1.03} c${r * 0.15},${-r * 0.22} ${r * 0.42},${-r * 0.22} ${r * 0.55},${-r * 0.1} c${-r * 0.16},${r * 0.16} ${-r * 0.42},${r * 0.2} ${-r * 0.55},${r * 0.1}z`}
        fill={rot ? "#8A9A4A" : "url(#ld-leaf)"}
      />
      <ellipse cx={-r * 0.5} cy={r * 0.17} rx={r * 0.12} ry={r * 0.07} fill="#FF5F55" opacity={0.3} />
      <ellipse cx={r * 0.5} cy={r * 0.17} rx={r * 0.12} ry={r * 0.07} fill="#FF5F55" opacity={0.3} />
      {worried && (
        <path
          d={`M${-ex - r * 0.13},${by + r * 0.02} L${-ex + r * 0.11},${by - r * 0.06} M${ex + r * 0.13},${by + r * 0.02} L${ex - r * 0.11},${by - r * 0.06}`}
          {...stroke}
        />
      )}
      <g transform={`translate(${look[0] * r * 0.08},${look[1] * r * 0.06})`} style={{ transition: "transform .25s" }}>
        <g className="ld-blink">
          {[-1, 1].map((sg) => {
            const cx = sg * ex;
            if (rot) return <path key={sg} d={`M${cx - er},${ey - er} L${cx + er},${ey + er} M${cx + er},${ey - er} L${cx - er},${ey + er}`} {...stroke} />;
            const q = mood === "panic" ? 1.3 : 1;
            return (
              <g key={sg}>
                <ellipse cx={cx} cy={ey} rx={er * q} ry={er * 1.25 * q} fill="#2A211C" />
                <circle cx={cx + er * 0.35} cy={ey - er * 0.45} r={er * 0.4} fill="#fff" />
              </g>
            );
          })}
        </g>
      </g>
      {mood === "cool" && (
        <g>
          <rect x={-ex - r * 0.19} y={ey - r * 0.12} width={r * 0.38} height={r * 0.22} rx={r * 0.08} fill="#1F1A17" />
          <rect x={ex - r * 0.19} y={ey - r * 0.12} width={r * 0.38} height={r * 0.22} rx={r * 0.08} fill="#1F1A17" />
          <path d={`M${-ex + r * 0.19},${ey - r * 0.06} H${ex - r * 0.19}`} stroke="#1F1A17" strokeWidth={r * 0.05} />
          <path d={`M${-ex - r * 0.12},${ey - r * 0.06} l${r * 0.08},${-r * 0.02}`} stroke="#fff" strokeWidth={r * 0.03} strokeLinecap="round" opacity={0.7} />
        </g>
      )}
      {mood === "happy" && (
        <>
          <path d={`M${-r * 0.2},${my} Q0,${my + r * 0.32} ${r * 0.2},${my} Z`} fill={INK} />
          <ellipse cx={0} cy={my + r * 0.11} rx={r * 0.075} ry={r * 0.035} fill="#FF7B6B" />
        </>
      )}
      {mood === "ok" && <path d={`M${-r * 0.14},${my} Q0,${my + r * 0.13} ${r * 0.14},${my}`} {...stroke} />}
      {mood === "cool" && <path d={`M${-r * 0.12},${my + r * 0.02} Q${r * 0.04},${my + r * 0.13} ${r * 0.18},${my - r * 0.04}`} {...stroke} />}
      {mood === "worried" && <path d={`M${-r * 0.15},${my + r * 0.06} q${r * 0.075},${-r * 0.07} ${r * 0.15},0 t${r * 0.15},0`} {...stroke} />}
      {mood === "panic" && <ellipse cx={0} cy={my + r * 0.07} rx={r * 0.1} ry={r * 0.14} fill={INK} />}
      {rot && <path d={`M${-r * 0.15},${my + r * 0.1} Q0,${my - r * 0.04} ${r * 0.15},${my + r * 0.1}`} {...stroke} />}
      {worried && (
        <g transform={`translate(${r * 0.74},${-r * 0.4})`}>
          <path className="ld-drip" d={`M0,0 q${-r * 0.08},${r * 0.11} 0,${r * 0.14} q${r * 0.08},${-r * 0.03} 0,${-r * 0.14}z`} fill="#9BD6F7" stroke="#5AA9D6" strokeWidth={1} />
        </g>
      )}
      {rot && <Flies r={r} />}
    </g>
  );
}

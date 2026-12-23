type Props = { parts: number[]; done: number; size?: number; stroke?: number };

/** The "day plate": one section per meal, sized by its calories, coral once eaten. */
export function DayRing({ parts, done, size = 250, stroke = 24 }: Props) {
  const c = size / 2;
  const r = c - stroke / 2 - 1;
  const total = parts.reduce((a, b) => a + b, 0);
  const gap = ((stroke + 6) / r) * (180 / Math.PI);
  const point = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  let at = 0;
  const arcs = parts.map((part) => {
    const from = at + gap / 2;
    at += (part / total) * 360;
    const to = at - gap / 2;
    return `M${point(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`;
  });
  return (
    <svg className="day-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none" strokeWidth={stroke} strokeLinecap="round" aria-hidden="true">
      {arcs.map((d, i) => <path key={i} d={d} stroke="var(--ring-off)" />)}
      {arcs.slice(0, done).map((d, i) => (
        <path key={i} className="day-ring-on" d={d} pathLength={1} stroke="var(--coral)" style={{ transitionDelay: `${i * 450}ms` }} />
      ))}
    </svg>
  );
}

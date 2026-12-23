"use client";

import { useRef } from "react";

const GAP = 13;

type Props = { value: number; min: number; max: number; step: number; major: number; label: (n: number) => string; onChange: (n: number) => void };

/** Drag to change a number. The text box above it does the same job for keyboards and screen readers. */
export function Ruler({ value, min, max, step, major, label, onChange }: Props) {
  const drag = useRef<{ x: number; value: number } | null>(null);
  const at = value / step;
  const ticks = [];
  for (let i = Math.max(Math.round(min / step), Math.ceil(at) - 24); i <= Math.min(Math.round(max / step), Math.floor(at) + 24); i++) ticks.push(i);

  return (
    <div
      className="ruler"
      aria-hidden="true"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, value }; }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const moved = drag.current.value - ((e.clientX - drag.current.x) / GAP) * step;
        const next = Math.min(max, Math.max(min, Math.round(moved / step) * step));
        if (next !== value) onChange(Number(next.toFixed(2)));
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
      {ticks.map((i) => (
        <i key={i} className={i % major === 0 ? "is-major" : ""} style={{ left: `calc(50% + ${(i - at) * GAP}px)` }}>
          {i % major === 0 && <span>{label(i * step)}</span>}
        </i>
      ))}
      <b />
    </div>
  );
}

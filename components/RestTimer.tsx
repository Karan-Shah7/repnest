"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";

export type Rest = { end: number; total: number };

let sound: AudioContext | null = null;
/** Browsers only allow sound after a tap, so this runs when a set is ticked. */
export function readySound() { try { sound ??= new AudioContext(); void sound.resume(); } catch { /* no sound on this device */ } }
function ring() {
  try {
    navigator.vibrate?.([200, 100, 200]);
    if (!sound) return;
    for (const wait of [0, 0.28]) {
      const tone = sound.createOscillator(), volume = sound.createGain(), at = sound.currentTime + wait;
      tone.frequency.value = 880;
      volume.gain.setValueAtTime(0.25, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
      tone.connect(volume).connect(sound.destination);
      tone.start(at); tone.stop(at + 0.24);
    }
  } catch { /* no sound on this device */ }
}

/** Counts from the clock, so it is still right after the screen was locked. */
export function RestTimer({ rest, onChange }: { rest: Rest; onChange: (rest: Rest | null) => void }) {
  const [now, setNow] = useState(() => Date.now());
  const over = now >= rest.end, left = Math.max(0, Math.ceil((rest.end - now) / 1000));
  useEffect(() => {
    if (Date.now() >= rest.end) { setNow(Date.now()); return; }
    const timer = setInterval(() => { const t = Date.now(); setNow(t); if (t >= rest.end) { clearInterval(timer); if (t - rest.end < 3000) ring(); } }, 200);
    return () => clearInterval(timer);
  }, [rest.end]);
  const move = (by: number) => onChange({ end: Math.max(Date.now(), rest.end + by * 1000), total: Math.max(1, rest.total + by) });
  return (
    <div className={over ? "rest is-over" : "rest"} role="group" aria-label="Rest timer">
      <span className="sr-only" role="status">{over ? "Rest is over. Start your next set." : ""}</span>
      {over ? <p>Rest is over. Next set.</p> : (
        <>
          <button type="button" aria-label="15 seconds less" onClick={() => move(-15)}>−15</button>
          <p><b role="timer" aria-label={`${left} seconds left`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b><small>Rest</small></p>
          <button type="button" aria-label="15 seconds more" onClick={() => move(15)}>+15</button>
        </>
      )}
      <button type="button" aria-label={over ? "Close timer" : "Skip rest"} onClick={() => onChange(null)}>{over ? <Icon name="close" size={20} /> : "Skip"}</button>
      {!over && <i style={{ transform: `scaleX(${Math.min(1, (rest.end - now) / 1000 / rest.total)})` }} />}
    </div>
  );
}

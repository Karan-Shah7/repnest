"use client";

import { useEffect, useRef, useState } from "react";

/** Fills the ring when the phone scrolls into view and tilts it gently towards the mouse. */
export function PhoneTilt({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    const canTilt = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const move = (e: PointerEvent) => {
      if (!canTilt.matches) return;
      const box = el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      const x = Math.max(-1, Math.min(1, (e.clientX - box.left - box.width / 2) / innerWidth * 2));
      const y = Math.max(-1, Math.min(1, (e.clientY - box.top - box.height / 2) / innerHeight * 2));
      el.style.setProperty("--tilt-y", `${x * 11}deg`);
      el.style.setProperty("--tilt-x", `${-y * 7}deg`);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => { io.disconnect(); removeEventListener("pointermove", move); };
  }, []);

  return <div ref={ref} className={`phone-tilt${seen ? " is-seen" : ""}`}><div>{children}</div></div>;
}

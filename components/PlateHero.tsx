"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { StartLink } from "./StartLink";

const PlateScene = dynamic(() => import("./PlateScene"), { ssr: false });

const fade = (p: number, from: number, to: number) => {
  const t = Math.max(0, Math.min(1, (p - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

function canRun3D() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData || (nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 2) return false;
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

export function PlateHero() {
  const section = useRef<HTMLElement>(null);
  const first = useRef<HTMLDivElement>(null);
  const second = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const [mode, setMode] = useState<"loading" | "still" | "3d">("loading");
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => setMode(canRun3D() ? "3d" : "still"), []);

  useEffect(() => {
    if (mode !== "3d") return;
    const el = section.current!;
    const show = (node: HTMLElement, amount: number, shift: number) => {
      node.style.opacity = String(amount);
      node.style.visibility = amount < 0.02 ? "hidden" : "visible";
      node.style.transform = `translateY(${shift * (1 - amount)}px)`;
    };
    const onScroll = () => {
      if (!first.current || !second.current) return; // Leaving the page can scroll it once more after it is gone.
      const box = el.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, -box.top / Math.max(1, box.height - innerHeight)));
      progress.current = p;
      show(first.current, 1 - fade(p, 0.14, 0.28), -24);
      show(second.current, fade(p, 0.34, 0.48), 24);
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      io.disconnect();
      for (const node of [first.current, second.current]) node?.removeAttribute("style");
    };
  }, [mode]);

  return (
    <section ref={section} className={`hero${mode === "still" ? " is-still" : ""}`}>
      <div className="hero-stick">
        <div className="hero-copy">
          <div ref={first}>
            <h1 className="wide">Know what to eat. <br />Know what to lift.</h1>
            <p>Get your calorie target, a 7-day diet plan and a workout plan, built around your gym days. Free for everyone.</p>
            <div className="actions">
              <StartLink className="btn" text="Get started" />
              <Link className="btn btn-line" href="/demo">Try the demo</Link>
            </div>
          </div>
          <div ref={second} className="hero-second">
            <h2 className="wide">Your day, on one plate</h2>
            <p>Each section of the ring is a meal. It turns coral once you have eaten, so you always know what is left.</p>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <picture className={ready ? "is-hidden" : ""}>
            <source media="(prefers-reduced-motion: reduce)" srcSet="/img/thali.webp" />
            <img src={mode === "still" ? "/img/thali.webp" : "/img/plate.webp"} width={900} height={900} alt="" fetchPriority="high" />
          </picture>
          {mode === "3d" && <PlateScene progress={progress} running={visible} onReady={() => setReady(true)} onFail={() => { setReady(false); setMode("still"); }} />}
        </div>
      </div>
    </section>
  );
}

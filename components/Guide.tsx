"use client";

import { useState } from "react";
import { type Exercise, LEVEL_NAME } from "@/lib/exercises";
import type { HowTo, Video } from "@/lib/howto";
import { BodyMap } from "./BodyMap";
import { Icon } from "./Icon";

const long = (s: number) => (s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} sec` : ""}`);

/** Nothing is asked from YouTube until someone taps play. */
function VideoCard({ video, name }: { video: Video; name: string }) {
  const [on, setOn] = useState(false);
  const frame = (f: HTMLIFrameElement | null) => { f?.focus({ preventScroll: true }); };
  return (
    <div className="video">
      {on
        ? <iframe ref={frame} src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1`} title={`${name}, video by ${video.by}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        : <button type="button" onClick={() => setOn(true)}><i><Icon name="play" size={30} /></i><strong>Watch how it is done</strong><small>{long(video.seconds)}, by {video.by}</small></button>}
      <p className="small">{video.quiet && "A short demonstration without talking. "}{video.note && `${video.note} `}{on ? <>Not playing? <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener noreferrer">Open it on YouTube<span className="sr-only"> (opens in a new tab)</span></a>.</> : "It plays from YouTube when you tap it."}</p>
    </div>
  );
}

/** Everything about one exercise, used on its own page and on top of the workout log. */
export function Guide({ e, howto, children }: { e: Exercise; howto?: HowTo; children?: React.ReactNode }) {
  const [low, high] = e.reps;
  return (
    <div className="guide">
      <section aria-label="About this exercise">
        <BodyMap main={e.main} also={e.also} />
        <dl className="facts">
          {howto ? <div><dt>You need</dt><dd>{howto.gear}</dd></div> : e.needs && <div><dt>You need</dt><dd>{e.needs}</dd></div>}
          <div><dt>Level</dt><dd>{LEVEL_NAME[e.level]}</dd></div>
          <div><dt>Usual target</dt><dd>{low} to {high} {e.hold ? "seconds" : "reps"}{e.side && " on each side"}</dd></div>
        </dl>
      </section>
      <section aria-label="How to do it">
        {howto ? (
          <>
            {howto.video ? <VideoCard key={howto.video.id} video={howto.video} name={e.name} /> : <p className="tip">We have not found a video we trust for this one yet. The steps below cover it.</p>}
            <h2>How to do it</h2>
            <ol className="steps">{howto.steps.map((s) => <li key={s}>{s}</li>)}</ol>
            <h2>Common mistakes</h2>
            <ul className="mistakes">{howto.mistakes.map(([wrong, fix]) => <li key={wrong}><strong>{wrong}</strong><p>{fix}</p></li>)}</ul>
          </>
        ) : <p className="tip">We are still writing the steps and choosing a video for this one.</p>}
        {children}
        <p className="small">This is general advice, not medical advice. Start light, and stop if you feel sharp pain. If you have an injury or a health condition, ask a doctor first.</p>
      </section>
    </div>
  );
}

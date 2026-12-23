"use client";

import Link from "next/link";
import { useState } from "react";
import { EXERCISES, LEVEL_NAME, MUSCLES, MUSCLE_NAME, type Muscle, TOOLS, TOOL_NAME, type Tool, toolOf } from "@/lib/exercises";
import { MuscleArt } from "./BodyMap";
import { Icon } from "./Icon";

type Look = { text: string; muscle: Muscle | null; tool: Tool | null };
const ALL: Look = { text: "", muscle: null, tool: null };
// Kept while moving between pages, so coming back from an exercise shows the same list.
let kept = ALL;

const LIST = EXERCISES.map((e) => ({ e, text: `${e.name} ${e.name.replaceAll("-", " ")} ${MUSCLE_NAME[e.main]} ${TOOL_NAME[toolOf(e)]} ${e.needs ?? ""}`.toLowerCase() }));

export function ExerciseLibrary() {
  const [look, setLook] = useState(kept);
  const change = (next: Partial<Look>) => { kept = { ...look, ...next }; setLook(kept); };
  const words = look.text.toLowerCase().split(/\s+/).filter(Boolean);
  const found = LIST.filter(({ e, text }) => (!look.muscle || e.main === look.muscle) && (!look.tool || toolOf(e) === look.tool) && words.every((w) => text.includes(w))).map(({ e }) => e);
  const chips = <T extends string>(label: string, name: string, any: string, options: readonly T[], names: Record<T, string>, value: T | null, set: (v: T | null) => void) => (
    <fieldset className="filter"><legend className="sr-only">{label}</legend>
      {[null, ...options].map((o) => <label key={o ?? "all"} className="chip"><input type="radio" name={name} checked={value === o} onChange={() => set(o)} /><span>{o ? names[o] : any}</span></label>)}
    </fieldset>
  );
  return (
    <main className="app library">
      <Link className="text-link back" href="/workout"><Icon name="back" size={20} />Workout</Link>
      <h1 className="wide">Exercise library</h1>
      <label className="search"><span className="sr-only">Search exercises</span><Icon name="search" /><input type="search" placeholder="Search an exercise" value={look.text} onChange={(ev) => change({ text: ev.target.value })} /></label>
      {chips("Muscle", "muscle", "All muscles", MUSCLES, MUSCLE_NAME, look.muscle, (muscle) => change({ muscle }))}
      {chips("Equipment", "tool", "Any equipment", TOOLS, TOOL_NAME, look.tool, (tool) => change({ tool }))}
      <p className="found" role="status">{found.length} {found.length === 1 ? "exercise" : "exercises"}</p>
      {found.length === 0 && <><p className="help">Nothing matches. Try fewer words or another filter.</p><button type="button" className="link-btn" onClick={() => change(ALL)}>Show all exercises</button></>}
      {MUSCLES.map((m) => {
        const list = found.filter((e) => e.main === m);
        return list.length > 0 && (
          <section key={m} className="muscle-group" aria-labelledby={`m-${m}`}>
            <header><MuscleArt muscle={m} /><h2 id={`m-${m}`}>{MUSCLE_NAME[m]}</h2></header>
            <ul className="move-list two-up">{list.map((e) => <li key={e.id}><Link href={`/workout/exercises/${e.id}`} prefetch={false}><span><strong>{e.name}</strong><small>{TOOL_NAME[toolOf(e)]}. {LEVEL_NAME[e.level]}</small></span><Icon name="back" size={20} /></Link></li>)}</ul>
          </section>
        );
      })}
    </main>
  );
}

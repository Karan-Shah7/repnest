"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EXERCISES, type Exercise, MUSCLES, MUSCLE_NAME, type Muscle, TOOLS, TOOL_NAME, type Tool, canDo, getExercise, toolOf } from "@/lib/exercises";
import { ACTIVITIES, type Activity, type Cardio, type Unit, fromKm, lengthUnit, toKm } from "@/lib/log";
import { type Item, REST, SETS, type Session, type Setup, itemFor, restText, setsText, swapsForExercise } from "@/lib/workout";
import type { HowTo } from "@/lib/howto";
import { Guide } from "./Guide";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

function Row({ e, item, name, checked, onPick }: { e: Exercise; item: Item; name: string; checked: boolean; onPick: () => void }) {
  return (
    <label className="swap-row">
      <input type="radio" name={name} checked={checked} onChange={onPick} />
      <span><strong>{e.name}</strong><small>{MUSCLE_NAME[e.main]}, {TOOL_NAME[toolOf(e)].toLowerCase()}</small><small>{setsText(item)}</small>{e.needs && <small>You need: {e.needs.toLowerCase()}</small>}</span>
      <i />
    </label>
  );
}

export function SwapExercise({ setup, session, id, onUse, onClose }: { setup: Setup; session: Session; id: string; onUse: (e: Exercise) => void; onClose: () => void }) {
  const swaps = useMemo(() => swapsForExercise(setup, session, id), [setup, session, id]);
  const [picked, setPicked] = useState("");
  const [tool, setTool] = useState<Tool | null>(null);
  const [all, setAll] = useState(false);
  const now = getExercise(id)!;
  const tools = TOOLS.filter((t) => swaps.some((e) => toolOf(e) === t)), fits = swaps.filter((e) => !tool || toolOf(e) === tool);
  const shown = all ? fits : fits.slice(0, 6), choice = shown.find((e) => e.id === picked) ?? shown[0];
  return (
    <Sheet title="Swap exercise" onClose={onClose}>
      {(close) => swaps.length === 0 ? <p className="help">There is nothing else for {MUSCLE_NAME[now.main].toLowerCase()} with your equipment and experience that is not already in this workout.</p> : (
        <>
          <p className="help">Now: {now.name}. These train the same muscle, closest match first.</p>
          {tools.length > 1 && <div className="filter" role="group" aria-label="Equipment">
            {[null, ...tools].map((t) => <label key={t ?? "all"} className="chip"><input type="radio" name="tool" checked={tool === t} onChange={() => setTool(t)} /><span>{t ? TOOL_NAME[t] : "All"}</span></label>)}
          </div>}
          <fieldset><legend className="sr-only">Choose an exercise</legend>
            {shown.map((e) => <Row key={e.id} e={e} item={itemFor(e, setup)} name="swap" checked={choice?.id === e.id} onPick={() => setPicked(e.id)} />)}
          </fieldset>
          {!all && fits.length > 6 && <button type="button" className="btn btn-line btn-wide" onClick={() => setAll(true)}>Show more</button>}
          {setup.place !== "gym" && <p className="small">Your plan is set to {setup.place === "none" ? "no equipment" : "dumbbells only"}. For cables and machines, <Link href="/workout/setup">change it to full gym</Link>.</p>}
          <footer><button type="button" className="btn btn-wide" onClick={() => { onUse(choice); close(); }}>Use this exercise</button></footer>
        </>
      )}
    </Sheet>
  );
}

export function AddExercise({ setup, session, onAdd, onClose }: { setup: Setup; session: Session; onAdd: (e: Exercise) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [picked, setPicked] = useState("");
  const taken = new Set(session.items.map((i) => i.id)), words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const list = EXERCISES.filter((e) => !taken.has(e.id) && canDo(e, setup.place, setup.level) && (!muscle || e.main === muscle) && words.every((w) => `${e.name} ${MUSCLE_NAME[e.main]} ${TOOL_NAME[toolOf(e)]}`.toLowerCase().includes(w)))
    .sort((a, b) => Number(session.muscles.includes(b.main)) - Number(session.muscles.includes(a.main)));
  const choice = list.find((e) => e.id === picked);
  return (
    <Sheet title="Add an exercise" onClose={onClose}>
      {(close) => (
        <>
          <label className="search"><Icon name="search" size={20} /><span className="sr-only">Search exercises</span><input type="search" value={text} placeholder="Try cable or machine" onChange={(e) => setText(e.target.value)} /></label>
          <div className="filter" role="group" aria-label="Muscle">
            {[null, ...MUSCLES].map((m) => <label key={m ?? "all"} className="chip"><input type="radio" name="muscle" checked={muscle === m} onChange={() => setMuscle(m)} /><span>{m ? MUSCLE_NAME[m] : "All"}</span></label>)}
          </div>
          <fieldset><legend className="sr-only">Choose an exercise</legend>{list.map((e) => <Row key={e.id} e={e} item={itemFor(e, setup)} name="add" checked={picked === e.id} onPick={() => setPicked(e.id)} />)}</fieldset>
          {!list.length && <p className="help">Nothing matches. Try another word or muscle.</p>}
          <footer><button type="button" className="btn btn-wide" disabled={!choice} onClick={() => { onAdd(choice!); close(); }}>{choice ? "Add to workout" : "Pick an exercise"}</button></footer>
        </>
      )}
    </Sheet>
  );
}

function Stepper({ label, value, text, min, max, step, onChange }: { label: string; value: number; text: string; min: number; max: number; step: number; onChange: (n: number) => void }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" className="round" aria-label={`Less: ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}><Icon name="minus" /></button>
      <b aria-live="polite">{text}</b>
      <button type="button" className="round" aria-label={`More: ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}><Icon name="plus" /></button>
    </div>
  );
}

export function EditExercise({ item, where, onSave, onRemove, onClose }: { item: Item; where: string; onSave: (item: Item) => void; onRemove: () => void; onClose: () => void }) {
  const [now, setNow] = useState(item);
  const e = getExercise(item.id)!, step = e.hold ? 5 : 1, most = e.hold ? 300 : 50, unit = e.hold ? "Seconds" : "Reps", [low, high] = now.reps;
  return (
    <Sheet title={e.name} onClose={onClose}>
      {(close) => (
        <>
          <p className="help">{where}</p>
          <Stepper label="Sets" value={now.sets} text={String(now.sets)} min={SETS[0]} max={SETS[1]} step={1} onChange={(sets) => setNow({ ...now, sets })} />
          <Stepper label={`${unit}, from`} value={low} text={String(low)} min={step} max={most} step={step} onChange={(n) => setNow({ ...now, reps: [n, Math.max(n, high)] })} />
          <Stepper label={`${unit}, up to`} value={high} text={String(high)} min={step} max={most} step={step} onChange={(n) => setNow({ ...now, reps: [Math.min(n, low), n] })} />
          <Stepper label="Rest between sets" value={now.rest} text={restText(now.rest)} min={REST[0]} max={REST[1]} step={15} onChange={(rest) => setNow({ ...now, rest })} />
          <button type="button" className="btn btn-line btn-wide btn-delete" onClick={() => { onRemove(); close(); }}><Icon name="bin" size={20} />Remove from this workout</button>
          <footer><button type="button" className="btn btn-wide" onClick={() => { onSave(now); close(); }}>Save</button></footer>
        </>
      )}
    </Sheet>
  );
}

/** How to do it, on top of the workout, so nothing typed there is lost. */
export function HowToSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const [all, setAll] = useState<Record<string, HowTo> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let here = true; import("@/lib/howto").then((m) => { if (here) setAll(m.HOWTO); }, () => { if (here) setFailed(true); }); return () => { here = false; }; }, []);
  const e = getExercise(id)!;
  return <Sheet title={e.name} onClose={onClose}>{() => failed ? <p className="error" role="alert">We could not load this. Check your internet connection, close this and try again.</p> : all ? <Guide e={e} howto={all[id]} /> : <p className="help">Loading…</p>}</Sheet>;
}

const typed = (text: string) => (/^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : NaN);

export function CardioSheet({ entry, date, day, unit, onSave, onRemove, onClose }: { entry: Cardio | null; date: string; day: string; unit: Unit; onSave: (c: Cardio) => void; onRemove: () => void; onClose: () => void }) {
  const [activity, setActivity] = useState<Activity>(entry?.activity ?? "walk");
  const [minutes, setMinutes] = useState(entry ? String(entry.minutes) : "");
  const [far, setFar] = useState(entry?.km ? String(fromKm(entry.km, unit)) : "");
  const [wrong, setWrong] = useState<{ minutes?: string; far?: string }>({});
  const length = lengthUnit(unit);
  const save = (close: () => void) => {
    const m = typed(minutes), km = far.trim() ? toKm(typed(far), unit) : 0;
    const bad = { minutes: m >= 1 && m <= 1440 ? undefined : "Enter the minutes, from 1 to 1,440.", far: km >= 0 && km <= 1000 ? undefined : `Enter the distance in ${length}, or leave it empty.` };
    if (bad.minutes || bad.far) return setWrong(bad);
    const now = Date.now();
    onSave({ kind: "cardio", id: entry?.id ?? `cardio-${now.toString(36)}-${Math.random().toString(36).slice(2, 8).padEnd(6, "0")}`, date, at: now, activity, minutes: Math.round(m), km });
    close();
  };
  return (
    <Sheet title={entry ? "Edit cardio" : "Add cardio"} onClose={onClose}>
      {(close) => (
        <form className="cardio-form" noValidate onSubmit={(e) => { e.preventDefault(); save(close); }}>
          <p className="help">{day}</p>
          <label className="field">Activity<select value={activity} onChange={(e) => setActivity(e.target.value as Activity)}>{Object.entries(ACTIVITIES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <div className="two">
            <label className="field">Minutes<input inputMode="numeric" autoComplete="off" value={minutes} aria-invalid={!!wrong.minutes} onChange={(e) => { setMinutes(e.target.value); setWrong({}); }} /></label>
            <label className="field">Distance, {length}<input inputMode="decimal" autoComplete="off" placeholder="Optional" value={far} aria-invalid={!!wrong.far} onChange={(e) => { setFar(e.target.value); setWrong({}); }} /></label>
          </div>
          {(wrong.minutes || wrong.far) && <p className="error" role="alert">{wrong.minutes ?? wrong.far}</p>}
          {entry && <button type="button" className="btn btn-line btn-wide btn-delete" onClick={() => { onRemove(); close(); }}><Icon name="bin" size={20} />Delete this cardio</button>}
          <footer><button className="btn btn-wide">Save cardio</button></footer>
        </form>
      )}
    </Sheet>
  );
}

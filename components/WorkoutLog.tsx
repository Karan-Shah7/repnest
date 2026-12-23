"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type Exercise, MUSCLE_NAME, TOOL_NAME, getExercise, toolOf } from "@/lib/exercises";
import { type Last, type Lift, type Log, type Move, type SetDone, type Unit, advise, asMove, choicesFor, doneText, finished, fromKg, heavier, helps, lastTimes, liftOn, loadLog, newLift, rangesFor, saveEntry, setsDone, toKg, weightHint } from "@/lib/log";
import { loadAnswers, toProfile } from "@/lib/profile";
import { type Session, type Setup, addExercise, dateKey, loadWorkout, replaceWith, sessionName, sessionOn, setsText } from "@/lib/workout";
import { newBests, setText } from "@/lib/progress";
import { Icon } from "./Icon";
import { type Rest, RestTimer, readySound } from "./RestTimer";
import { useSession } from "./Session";
import { AddExercise, HowToSheet, SwapExercise } from "./WorkoutSheets";

type Typed = { kg: string; reps: string };
type Screen = { date: string; live: boolean; setup: Setup; unit: Unit; log: Log; lift: Lift; name: string };

const number = (text: string) => (/^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : NaN);
export const dayText = (date: string) => { const [y, m, d] = date.split("-").map(Number); return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date(y, m - 1, d)); };
const nameOf = (l: Lift) => sessionName([...new Set(l.moves.map((m) => getExercise(m.id)!.main))]);
// Kept while moving between pages, so a look at the plan does not lose the timer.
let running: Rest | null = null;

function MoveCard({ move, current, history, unit, onSets, onSwap, onHow, onRemove }: { move: Move; current: boolean; history: Last[]; unit: Unit; onSets: (log: Move["log"], ticked: boolean) => void; onSwap: () => void; onHow: () => void; onRemove: () => void }) {
  const e = getExercise(move.id)!, last = history[0], advice = advise(move, history, unit);
  const ranges = rangesFor(move.reps, move.log.length, !!advice?.climb);
  const [typed, setTyped] = useState<Record<number, Typed>>({});
  const [wrong, setWrong] = useState<{ set: number; box: "kg" | "reps"; text: string } | null>(null);
  const weighs = e.kit !== "none" || /backpack/i.test(`${e.name} ${e.needs ?? ""}`), body = toolOf(e) === "body";
  const started = move.log.some(Boolean);

  const card = useRef<HTMLLIElement>(null);
  // The buttons open for the next set of the exercise someone is on, or for the set they tap.
  const [asked, setAsked] = useState<number | null | undefined>(undefined);
  const [typing, setTyping] = useState<number | null>(null);
  const next = move.log.indexOf(null), picking = asked !== undefined ? asked : (current || started) && next >= 0 ? next : null;

  /** The grey weight: the suggestion for this set, moved by as much as the set before was above or below its own. */
  const guess = (i: number): string => {
    const at = move.log.slice(0, i).findLastIndex(Boolean), prev = move.log[at], plan = (n: number) => advice!.kg[Math.min(n, advice!.kg.length - 1)];
    const kg = advice ? Math.max(0, plan(i) + (prev ? prev[0] - plan(at) : 0)) : prev ? prev[0] : body || !weighs ? 0 : null;
    return kg === null ? "" : String(fromKg(kg, unit));
  };
  const shown = (i: number): Typed => typed[i] ?? (move.log[i] ? { kg: String(fromKg(move.log[i][0], unit)), reps: String(move.log[i][1]) } : { kg: "", reps: "" });
  const check = (t: Typed, i: number): SetDone | { box: "kg" | "reps"; text: string } => {
    const kg = weighs ? number(t.kg.trim() || guess(i)) : 0, reps = number(t.reps);
    if (!(toKg(kg, unit) <= 1000)) return { box: "kg", text: t.kg.trim() ? "Enter the weight as a number." : "Enter the weight first. Use 0 for no weight." };
    if (!Number.isInteger(reps) || reps < 1 || reps > 999) return { box: "reps", text: t.reps.trim() ? `Enter the ${e.hold ? "seconds" : "reps"} as a whole number.` : `Tap how many ${e.hold ? "seconds" : "reps"} you did.` };
    return [toKg(kg, unit), reps];
  };
  const put = (i: number, set: SetDone | null, ticked = false) => onSets(move.log.map((s, n) => (n === i ? set : s)), ticked);
  const type = (i: number, t: Typed) => {
    setTyped({ ...typed, [i]: t }); setWrong(null);
    if (move.log[i] && t.reps.trim() && (!weighs || t.kg.trim())) { const set = check(t, i); if (Array.isArray(set)) put(i, set); }
  };
  const tick = (i: number, reps?: number) => {
    if (move.log[i] && reps === undefined) { setAsked(undefined); setTyping(null); return put(i, null); }
    const now = shown(i), set = check(reps === undefined ? now : { ...now, reps: String(reps) }, i);
    if (!Array.isArray(set)) {
      setWrong({ set: i, ...set });
      if (set.box === "reps") setAsked(i);
      card.current?.querySelector<HTMLInputElement>(`[data-box="${set.box}-${i}"]`)?.focus();
      return;
    }
    setWrong(null);
    setTyped(({ [i]: _, ...rest }) => rest);
    setAsked(undefined); setTyping(null);
    put(i, set, !move.log[i]);
  };

  const repsName = e.hold ? "Seconds" : "Reps", kgName = helps(e.id) ? `Help, ${unit}` : body ? `Added ${unit}` : unit;
  return (
    <li className="log-move" ref={card}>
      <div className="log-head">
        <div><small>{MUSCLE_NAME[e.main]}, {TOOL_NAME[toolOf(e)].toLowerCase()}</small><h2><button type="button" aria-haspopup="dialog" onClick={onHow}>{e.name}<span className="how"><Icon name="play" size={16} />How to do it</span></button></h2><p>{advice?.climb ? `${move.log.length} ${move.log.length === 1 ? "set" : "sets"}, more weight each set` : setsText(move)}</p></div>
        {!started && <button type="button" className="round" aria-label={`Swap ${e.name}`} onClick={onSwap}><Icon name="swap" /></button>}
      </div>
      {last && <p className="log-last">Last time {doneText(last.move, unit)}</p>}
      <div className={advice?.up ? "advice is-up" : "advice"}><strong>{advice ? advice.today : weighs && !body ? "First time: choose your weight" : "First time"}</strong><p>{advice ? advice.why : weighs && !body ? `Pick one you can lift ${move.reps[0]} to ${move.reps[1]} times. You can go up each set if you like.` : `Aim for ${move.reps[0]} to ${move.reps[1]} ${e.hold ? "seconds" : "reps"} in each set.`}</p></div>
      <h3>What you did</h3>
      {weighs && <p className="log-hint">{weightHint(e)}</p>}
      <div className={weighs ? "sets-grid" : "sets-grid no-weight"}>
        <div aria-hidden="true"><span>Set</span>{weighs && <span>{kgName}</span>}<span>{repsName}</span><span>Done</span></div>
        {move.log.map((done, i) => {
          const t = shown(i), target = ranges[i][0] === ranges[i][1] ? String(ranges[i][0]) : `${ranges[i][0]}–${ranges[i][1]}`, bad = (box: "kg" | "reps") => (wrong?.set === i && wrong.box === box ? { "aria-invalid": true, "aria-describedby": `wrong-${e.id}` } : {});
          const enter = (ev: React.KeyboardEvent) => { if (ev.key === "Enter" && !done) tick(i); };
          return (
            <div key={i} className={done ? "is-done" : ""} role="group" aria-label={`Set ${i + 1}, target ${ranges[i][0]} to ${ranges[i][1]} ${repsName.toLowerCase()}`}>
              <b>{i + 1}</b>
              {weighs && <input inputMode="decimal" enterKeyHint="done" autoComplete="off" aria-label={`${kgName}, set ${i + 1}`} {...bad("kg")} data-box={`kg-${i}`} maxLength={7} placeholder={guess(i)} value={t.kg} onChange={(ev) => type(i, { ...t, kg: ev.target.value })} onKeyDown={enter} onFocus={(ev) => ev.target.select()} />}
              {typing === i
                ? <input autoFocus inputMode="numeric" enterKeyHint="done" autoComplete="off" aria-label={`${repsName}, set ${i + 1}`} {...bad("reps")} data-box={`reps-${i}`} maxLength={4} value={t.reps} onChange={(ev) => type(i, { ...t, reps: ev.target.value })} onKeyDown={enter} onFocus={(ev) => ev.target.select()} />
                : <button type="button" className={t.reps ? "reps-box" : "reps-box is-target"} data-box={`reps-${i}`} aria-expanded={picking === i} aria-label={`${repsName}, set ${i + 1}: ${t.reps || `target ${target}`}`} onClick={() => { setTyping(null); setAsked(picking === i ? null : i); }}>{t.reps || target}</button>}
              <button type="button" className="tick" aria-pressed={!!done} aria-label={`Set ${i + 1} done`} onClick={() => tick(i)}><Icon name="check" stroke={3} /></button>
              {picking === i && typing !== i && (
                <div className="reps-pick" role="group" aria-label={`How many ${repsName.toLowerCase()} did you do in set ${i + 1}?`}>
                  <p>How many {repsName.toLowerCase()} did you do?</p>
                  {choicesFor(ranges[i], e.hold).map((n) => <button key={n} type="button" className={n >= ranges[i][0] && n <= ranges[i][1] ? "in-range" : ""} aria-pressed={t.reps === String(n)} onClick={() => tick(i, n)}>{n}</button>)}
                  <button type="button" className="other" onClick={() => setTyping(i)}>Other</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {wrong && <p className="error" role="alert" id={`wrong-${e.id}`}>{wrong.text}</p>}
      <div className="log-more">
        {move.log.length < 12 && <button type="button" className="link-btn" onClick={() => onSets([...move.log, null], false)}>Add a set</button>}
        {move.log.length > 1 && !move.log.at(-1) && <button type="button" className="link-btn" onClick={() => { setTyped(({ [move.log.length - 1]: _, ...rest }) => rest); setWrong(null); onSets(move.log.slice(0, -1), false); }}>Remove a set</button>}
        {!started && <button type="button" className="link-btn" onClick={onRemove}>Skip exercise</button>}
      </div>
    </li>
  );
}

export function WorkoutLog() {
  const router = useRouter();
  const { version, day: calendarDay } = useSession();
  const [screen, setScreen] = useState<Screen | null>(null);
  const [none, setNone] = useState(false);
  const [open, setOpen] = useState<{ kind: "swap" | "how"; id: string } | { kind: "add" } | null>(null);
  const [rest, setRestState] = useState<Rest | null>(null);
  const [saved, setSaved] = useState(true);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  // Marked as done without sets, and now someone adds them.
  const quick = useRef(false);
  // The date this page was opened on, so a workout that runs past midnight stays on its own day.
  const opened = useRef("");
  const [sure, setSure] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const setRest = (r: Rest | null) => { running = r; setRestState(r); };

  useEffect(() => {
    const answers = loadAnswers(), profile = toProfile(answers), plan = loadWorkout();
    if (!profile) { router.replace("/start"); return; }
    if (!plan) { router.replace("/workout/setup"); return; }
    const today = dateKey(new Date()), asked = new URLSearchParams(location.search).get("date") ?? (opened.current ||= today);
    const [y, m, d] = asked.split("-").map(Number), day = new Date(y, m - 1, d), date = !Number.isNaN(day.getTime()) && dateKey(day) === asked && asked <= today ? asked : today;
    const log = loadLog(), session = sessionOn(plan, date === asked ? day : new Date()), saved = liftOn(log, date);
    if (saved?.done && !setsDone(saved)) { quick.current = true; setEditing(true); }
    if (!saved && !session?.items.length) { setNone(true); return; }
    // When an account brings news, keep a workout that is open but has nothing ticked yet.
    setScreen((old) => { const lift = saved ?? (old?.date === date && !setsDone(old.lift) ? old.lift : newLift(date, session!, Date.now(), date === today)); return { date, live: date === today || (!!old?.live && old.date === date && !lift.done && setsDone(lift) > 0), setup: { ...plan.setup, goal: profile.goal }, unit: answers.weightUnit, log, lift, name: nameOf(lift) }; });
    if (running && running.end > Date.now()) setRestState(running);
  }, [router, version, calendarDay]);

  // Keeps the phone's screen on during the workout, where the browser allows it.
  const awake = !!screen?.live && !screen.lift.done;
  useEffect(() => {
    if (!awake || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null, gone = false;
    const hold = () => { if (document.visibilityState === "visible") navigator.wakeLock.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }, () => {}); };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => { gone = true; document.removeEventListener("visibilitychange", hold); void lock?.release(); };
  }, [awake]);

  const back = <Link className="text-link back" href="/workout"><Icon name="back" size={20} />Workout</Link>;
  if (none) return <main className="app log">{back}<h1 className="wide">Nothing to log</h1><p className="help">This is a rest day. To train anyway, pick your muscles on the Workout page first.</p></main>;
  if (!screen) return <main className="app log" aria-busy="true"><h1 className="wide">Workout</h1></main>;

  const { date, live, setup, unit, log, lift, name } = screen, count = setsDone(lift), total = lift.moves.reduce((n, m) => n + m.log.length, 0);
  const session: Session = { muscles: [...new Set(lift.moves.map((m) => getExercise(m.id)!.main))], items: lift.moves };

  const change = (next: Lift) => {
    const now = Date.now(), l = { ...next, at: now };
    if (count && !setsDone(l) && !quick.current) l.done = false;
    // Someone may open the page long before the first set.
    if (l.start && !count && setsDone(l) && now - l.start > 30 * 60000) l.start = now - 5 * 60000;
    const stored = !!liftOn(log, date);
    if (!setsDone(l) && !stored) { setScreen({ ...screen, lift: l }); return; }
    const result = saveEntry(l, date);
    setSaved(result.ok);
    setScreen({ ...screen, lift: l, log: result.log });
  };
  const setMoves = (moves: Move[]) => change({ ...lift, moves });
  const setSets = (id: string, sets: Move["log"], ticked: boolean) => {
    const moves = lift.moves.map((m) => (m.id === id ? { ...m, sets: sets.length, log: sets } : m));
    setNote("");
    setMoves(moves);
    if (!ticked || !live || lift.done) return;
    readySound();
    const pause = lift.moves.find((m) => m.id === id)!.rest;
    setRest(moves.some((m) => m.log.includes(null)) && pause ? { end: Date.now() + pause * 1000, total: pause } : null);
  };
  const useInstead = (id: string, e: Exercise) => setMoves(replaceWith(session, id, e, setup).items.map((item, i) => (item.id === lift.moves[i].id ? lift.moves[i] : asMove(item))));
  const finish = () => {
    if (!count) { setNote("Tick at least one set first."); return; }
    setRest(null); setEditing(false);
    change(lift.done ? lift : finished(lift));
    scrollTo(0, 0);
    requestAnimationFrame(() => top.current?.focus());
  };
  const remove = () => { setRest(null); if (saveEntry({ kind: "gone", id: lift.id, at: Date.now() }, date).ok) router.push("/workout"); else setSaved(false); };
  const failed = !saved && <p className="error" role="alert">This browser is not letting us save, so this workout will be lost when you close the page.</p>;

  if (lift.done && !editing) {
    const records = newBests(log, date), up = heavier(log, lift).filter((m) => !records.some((b) => b.id === m.id));
    return (
      <main className="app log">
        {back}
        <h1 className="wide" ref={top} tabIndex={-1}>Workout done</h1>
        <p className="help">{name}, {dayText(date)}</p>
        <p className="done-line"><b className="wide">{count}</b> {count === 1 ? "set" : "sets"}{lift.minutes > 0 && <> in <b className="wide">{lift.minutes}</b> {lift.minutes === 1 ? "minute" : "minutes"}</>}</p>
        {records.length > 0 && <div className="tip"><strong>{records.length === 1 ? "New personal best" : `${records.length} new personal bests`}</strong>{records.map((b) => <p key={b.id}>{getExercise(b.id)!.name}, {setText(b.id, b.set, unit)}</p>)}</div>}
        {up.length > 0 && <p className="tip"><strong>You moved up on {up.length} {up.length === 1 ? "exercise" : "exercises"}</strong>{new Intl.ListFormat("en-GB").format(up.map((m) => getExercise(m.id)!.name))}</p>}
        <Results lift={lift} unit={unit} />
        {failed}
        <div className="own-actions"><button type="button" className="btn btn-line" onClick={() => { setEditing(true); scrollTo(0, 0); }}>Change something</button><Link className="btn btn-line" href="/workout/progress">See progress</Link><Link className="btn" href="/workout">Back to Workout</Link></div>
      </main>
    );
  }

  return (
    <main className={rest ? "app log has-rest" : "app log"}>
      {back}
      <h1 className="wide" ref={top} tabIndex={-1}>{name}</h1>
      <p className="help">{live ? "Today" : dayText(date)}, <span aria-live="polite">{count} of {total} sets done</span></p>
      <div className="log-bar" aria-hidden="true"><i style={{ transform: `scaleX(${total ? count / total : 0})` }} /></div>
      <p className="tip">Grey shows our suggestion: the weight, and the range of reps to aim for. After each set, tap how many reps you did. Change the weight first if you used a different one.{live && !lift.done && " The rest timer starts by itself."}</p>
      <ul className="log-list">
        {lift.moves.map((m) => <MoveCard key={m.id} move={m} current={m === lift.moves.find((x) => x.log.includes(null))} history={lastTimes(log, m.id, date)} unit={unit} onSets={(sets, ticked) => setSets(m.id, sets, ticked)} onSwap={() => setOpen({ kind: "swap", id: m.id })} onHow={() => setOpen({ kind: "how", id: m.id })} onRemove={() => setMoves(lift.moves.filter((x) => x.id !== m.id))} />)}
      </ul>
      <button type="button" className="btn btn-line btn-wide add-move" onClick={() => setOpen({ kind: "add" })}><Icon name="plus" size={20} />Add an exercise</button>
      {note && <p className="error" role="alert">{note}</p>}
      {failed}
      <button type="button" className="btn btn-wide finish" onClick={finish}>{lift.done ? "Save changes" : "Finish workout"}</button>
      <p className="small">{count ? "Every set is saved as you tick it." : "Nothing is saved until you tick a set."} Changes here are for this workout only and do not change your plan.</p>
      {count > 0 && (sure
        ? <div className="tip" role="alert"><p><strong>Delete this workout log?</strong>All {count} {count === 1 ? "set" : "sets"} will be removed. This cannot be undone.</p><div className="own-actions"><button type="button" className="btn btn-line" onClick={() => setSure(false)}>Keep it</button><button type="button" className="btn" onClick={remove}>Delete</button></div></div>
        : <button type="button" className="btn btn-line btn-wide btn-delete" onClick={() => setSure(true)}><Icon name="bin" size={20} />Delete this workout log</button>)}
      {rest && <div className="toast-slot"><RestTimer rest={rest} onChange={setRest} /></div>}
      {open?.kind === "swap" && <SwapExercise setup={setup} session={session} id={open.id} onUse={(e) => useInstead(open.id, e)} onClose={() => setOpen(null)} />}
      {open?.kind === "how" && <HowToSheet id={open.id} onClose={() => setOpen(null)} />}
      {open?.kind === "add" && <AddExercise setup={setup} session={session} onAdd={(e) => setMoves([...lift.moves, asMove(addExercise(session, e, setup).items.find((i) => i.id === e.id)!)])} onClose={() => setOpen(null)} />}
    </main>
  );
}

/** What was lifted, one line for each exercise that was done. */
export function Results({ lift, unit }: { lift: Lift; unit: Unit }) {
  return <ul className="results">{lift.moves.filter((m) => m.log.some(Boolean)).map((m) => <li key={m.id}><strong>{getExercise(m.id)!.name}</strong><span>{doneText(m, unit)}</span></li>)}</ul>;
}

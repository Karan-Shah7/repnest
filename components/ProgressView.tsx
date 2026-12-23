"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, type PointerEvent, useEffect, useState } from "react";
import { getExercise } from "@/lib/exercises";
import { ACTIVITIES, type Lift, type Log, type Unit, cardioOn, entries, fromKg, fromKm, helps, lengthUnit, liftOn, loadLog, setsDone, setsPlanned, stateOf } from "@/lib/log";
import { DAYS } from "@/lib/plan";
import { type Mark, type Point, bests, history, loggedExercises, markOn, pointsFor, recordMissed, setText, ticksFor, weekCount } from "@/lib/progress";
import { loadAnswers, toProfile } from "@/lib/profile";
import { type WorkoutPlan, dateKey, loadWorkout, sessionName, weekdayOf } from "@/lib/workout";
import { Icon } from "./Icon";
import { useSession } from "./Session";
import { Results, dayText } from "./WorkoutLog";

const toDate = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); };
const short = (key: string, year = false) => toDate(key).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(year && { year: "numeric" }) });
const nameOf = (l: Lift) => sessionName([...new Set(l.moves.map((m) => getExercise(m.id)!.main))]);
const MARKS: Record<NonNullable<Mark>, string> = { done: "Done", part: "Unfinished", missed: "Missed" };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const cardioText = (c: { minutes: number; km: number }, unit: Unit) => `${plural(c.minutes, "minute")}${c.km > 0 ? `, ${fromKm(c.km, unit)} ${lengthUnit(unit)}` : ""}`;

function Calendar({ plan, log, today, unit }: { plan: WorkoutPlan | null; log: Log; today: Date; unit: Unit }) {
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState(dateKey(today));
  const move = (by: number) => { const next = new Date(month.getFullYear(), month.getMonth() + by, 1), now = dateKey(next).slice(0, 7) === dateKey(today).slice(0, 7); setMonth(next); setPicked(now ? dateKey(today) : ""); };
  const first = Object.keys(log).sort()[0] ?? dateKey(today).slice(0, 7), here = dateKey(month).slice(0, 7);
  const days = Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1));
  const marks = days.map((d) => markOn(plan, log, d, today)), count = (m: Mark) => marks.filter((x) => x === m).length;
  const total = [`${count("done")} done`, count("part") && `${count("part")} unfinished`, count("missed") && `${count("missed")} missed`].filter(Boolean).join(", ");
  const day = picked && picked.startsWith(here) ? toDate(picked) : null, mark = day && marks[day.getDate() - 1], lift = day && liftOn(log, picked), cardio = day ? cardioOn(log, picked) : [];

  return (
    <section className="calendar" aria-labelledby="month">
      <header>
        <h2 id="month" aria-live="polite">{month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h2>
        <button type="button" className="round" aria-label="Month before" disabled={here <= first} onClick={() => move(-1)}><Icon name="back" /></button>
        <button type="button" className="round is-next" aria-label="Month after" disabled={here >= dateKey(today).slice(0, 7)} onClick={() => move(1)}><Icon name="back" /></button>
      </header>
      <p className="help">{total}</p>
      <div className="month" role="group" aria-label="Days">
        {DAYS.map((d) => <span key={d} aria-hidden="true">{d.slice(0, 3)}</span>)}
        {days.map((d, i) => {
          const key = dateKey(d), now = key === dateKey(today);
          return <button key={key} type="button" style={i === 0 ? { gridColumnStart: weekdayOf(d) + 1 } : undefined} className={`${marks[i] ? `is-${marks[i]}` : ""}${now ? " is-now" : ""}`} aria-pressed={key === picked} aria-label={`${dayText(key)}${now ? ", today" : ""}${marks[i] ? `, ${MARKS[marks[i]].toLowerCase()}` : ""}`} disabled={key > dateKey(today)} onClick={() => setPicked(key)}><b>{i + 1}</b></button>;
        })}
      </div>
      <ul className="month-key" aria-label="What the marks mean">{(["done", "part", "missed"] as const).map((m) => <li key={m}><i className={`is-${m}`} />{MARKS[m]}</li>)}</ul>
      {day && (
        <div className="tip" aria-live="polite">
          <strong>{dayText(picked)}</strong>
          {lift && stateOf(lift) !== "none" ? <p>{nameOf(lift)}. {MARKS[mark!]}{setsDone(lift) ? `, ${setsDone(lift)} of ${setsPlanned(lift)} sets` : ""}. <Link href={`/workout/log?date=${picked}`}>See this workout</Link></p>
            : mark === "missed" ? <p>You missed this workout.</p> : cardio.length === 0 && <p>{picked === dateKey(today) ? "Nothing logged yet today." : "No workout."}</p>}
          {cardio.map((c) => <p key={c.id}>{ACTIVITIES[c.activity]}, {cardioText(c, unit)}</p>)}
        </div>
      )}
    </section>
  );
}

/** One line for one exercise. Drag, tap or use the arrow keys to read each workout. */
function Chart({ id, points, unit }: { id: string; points: Point[]; unit: Unit }) {
  const [at, setAt] = useState(points.length - 1);
  const e = getExercise(id)!, weighs = points.some((p) => p.set[0] > 0), value = (p: Point) => (weighs ? fromKg(p.set[0], unit) : p.set[1]);
  const values = points.map(value), ticks = ticksFor(Math.min(...values), Math.max(...values)), low = ticks[0], high = ticks.at(-1)!;
  const start = toDate(points[0].date).getTime(), span = toDate(points.at(-1)!.date).getTime() - start || 1;
  const x = (p: Point) => ((toDate(p.date).getTime() - start) / span) * 100, y = (n: number) => 100 - ((n - low) / (high - low)) * 100;
  const now = points[Math.min(at, points.length - 1)], years = points[0].date.slice(0, 4) !== points.at(-1)!.date.slice(0, 4);
  const near = (ev: PointerEvent<HTMLDivElement>) => { const box = ev.currentTarget.getBoundingClientRect(), to = ((ev.clientX - box.left) / box.width) * 100; setAt(points.reduce((a, p, i) => (Math.abs(x(p) - to) < Math.abs(x(points[a]) - to) ? i : a), 0)); };
  const key = (ev: KeyboardEvent) => { const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: points.length - 1 }[ev.key]; if (next === undefined) return; ev.preventDefault(); setAt(Math.max(0, Math.min(points.length - 1, next))); };
  const what = weighs ? `${helps(id) ? "Help used" : "Heaviest set"} in ${unit}` : e.hold ? "Longest hold in seconds" : "Most reps in a set";
  return (
    <figure className="chart">
      <figcaption><b>{setText(id, now.set, unit)}</b><span>{short(now.date, years)}</span></figcaption>
      <p className="small">{what}{helps(id) && weighs && ". Lower is better"}</p>
      <div className="chart-area">
        <div className="chart-side" aria-hidden="true">{ticks.map((t) => <span key={t} style={{ top: `${y(t)}%` }}>{t}</span>)}</div>
        <div className="plot" role="slider" tabIndex={0} aria-label={`${e.name}, workout`} aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={points.indexOf(now) + 1} aria-valuetext={`${short(now.date, years)}, ${setText(id, now.set, unit)}`} onPointerDown={near} onPointerMove={near} onKeyDown={key}>
          {ticks.map((t) => <i key={t} className="grid-line" style={{ top: `${y(t)}%` }} />)}
          <i className="cross" style={{ left: `${x(now)}%` }} />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={points.map((p) => `${x(p)},${y(value(p))}`).join(" ")} /></svg>
          {points.map((p) => (points.length <= 16 || p === now) && <i key={p.date} className={p === now ? "chart-dot is-on" : "chart-dot"} style={{ left: `${x(p)}%`, top: `${y(value(p))}%` }} />)}
        </div>
      </div>
      <div className="chart-ends" aria-hidden="true"><span>{short(points[0].date, years)}</span><span>{short(points.at(-1)!.date, years)}</span></div>
      <details className="side-notes"><summary>Show as a list</summary>
        <table><thead><tr><th scope="col">Date</th><th scope="col">Best set</th></tr></thead><tbody>{[...points].reverse().map((p) => <tr key={p.date}><td>{short(p.date, true)}</td><td>{setText(id, p.set, unit)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

function Exercises({ log, today, unit }: { log: Log; today: Date; unit: Unit }) {
  const ids = loggedExercises(log);
  const [picked, setPicked] = useState("");
  const [all, setAll] = useState(false);
  const id = ids.includes(picked) ? picked : ids[0], every = pointsFor(log, id);
  const from = dateKey(new Date(today.getFullYear(), today.getMonth() - 3, today.getDate())), recent = every.filter((p) => p.date >= from), older = recent.length >= 2 && recent.length < every.length, points = older && !all ? recent : every;
  return (
    <section aria-labelledby="by-exercise">
      <h2 id="by-exercise">Progress by exercise</h2>
      <label className="field">Exercise<select value={id} onChange={(e) => setPicked(e.target.value)}>{ids.map((i) => <option key={i} value={i}>{getExercise(i)!.name}</option>)}</select></label>
      {older && <div className="filter" role="group" aria-label="Time">{[false, true].map((v) => <label key={String(v)} className="chip"><input type="radio" name="time" checked={all === v} onChange={() => setAll(v)} /><span>{v ? "All time" : "Last 3 months"}</span></label>)}</div>}
      {points.length > 1 ? <Chart key={`${id} ${points.length}`} id={id} points={points} unit={unit} />
        : <p className="tip"><strong>{setText(id, points[0].set, unit)}</strong>Done once, on {short(points[0].date, true)}. Log it again to see your line.</p>}
    </section>
  );
}

function Bests({ log, today, unit }: { log: Log; today: Date; unit: Unit }) {
  const [all, setAll] = useState(false);
  const list = bests(log), week = dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7));
  return (
    <section aria-labelledby="bests">
      <h2 id="bests">Personal bests</h2>
      <p className="help">Your best set of each exercise, newest first.</p>
      <ul className="best-list">
        {(all ? list : list.slice(0, 6)).map((b) => <li key={b.id}><span><strong>{getExercise(b.id)!.name}</strong><small>{short(b.date, true)}{b.beat && b.date > week && <em>New best</em>}</small></span><b>{setText(b.id, b.set, unit)}</b></li>)}
      </ul>
      {list.length > 6 && <button type="button" className="btn btn-line btn-wide" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${list.length}`}</button>}
    </section>
  );
}

function History({ log, unit }: { log: Log; unit: Unit }) {
  const [most, setMost] = useState(8);
  const list = history(log);
  return (
    <section aria-labelledby="history">
      <h2 id="history">Workout history</h2>
      <ul className="history">
        {list.slice(0, most).map((l) => l.kind === "cardio"
          ? <li key={l.id}><div><strong>{ACTIVITIES[l.activity]}</strong><small>{dayText(l.date)}</small><small>{cardioText(l, unit)}</small></div></li>
          : (
            <li key={l.id}><details>
              <summary><span><strong>{nameOf(l)}</strong><small>{dayText(l.date)}</small><small>{setsDone(l) ? `${setsDone(l)} of ${setsPlanned(l)} sets` : "Marked as done"}{l.done && l.minutes > 0 && `, ${plural(l.minutes, "minute")}`}{stateOf(l) === "part" && ", unfinished"}</small></span><Icon name="back" size={20} /></summary>
              {setsDone(l) > 0 && <Results lift={l} unit={unit} />}
              <Link className="link-btn" href={`/workout/log?date=${l.date}`}>{setsDone(l) ? "See or change this log" : "Add the sets you did"}</Link>
            </details></li>
          ))}
      </ul>
      {list.length > most && <button type="button" className="btn btn-line btn-wide" onClick={() => setMost(most + 20)}>Show more</button>}
    </section>
  );
}

export function ProgressView() {
  const router = useRouter();
  const { version, day } = useSession();
  const [data, setData] = useState<{ plan: WorkoutPlan | null; log: Log; today: Date; unit: Unit } | null>(null);
  useEffect(() => {
    const answers = loadAnswers(), plan = loadWorkout(), today = new Date();
    if (!toProfile(answers)) { router.replace("/start"); return; }
    setData({ plan, log: plan ? recordMissed(plan, loadLog(), today) : loadLog(), today, unit: answers.weightUnit });
  }, [router, version, day]);

  if (!data) return <main className="app" aria-busy="true"><h1 className="wide">Your progress</h1></main>;
  const { plan, log, today, unit } = data, week = plan && weekCount(plan, log, today), any = entries(log).length > 0;
  return (
    <main className="app looking-back">
      <Link className="text-link back" href="/workout"><Icon name="back" size={20} />Workout</Link>
      <h1 className="wide">Your progress</h1>
      {week && week.of > 0 && <p className="week-now"><b className="wide">{week.done} of {week.of}</b> {week.of === 1 ? "workout" : "workouts"} done this week</p>}
      <div className="progress-grid">
        <Calendar plan={plan} log={log} today={today} unit={unit} />
        {loggedExercises(log).length > 0 && <Exercises log={log} today={today} unit={unit} />}
        {bests(log).length > 0 && <Bests log={log} today={today} unit={unit} />}
        {any ? <History log={log} unit={unit} /> : <section><h2>Nothing to look back on yet</h2><p className="help">Log a workout, and your charts, personal bests and history will show up here.</p><Link className="btn btn-wide" href="/workout">Go to Workout</Link></section>}
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type Exercise, MUSCLES, MUSCLE_NAME, type Muscle, TOOL_NAME, getExercise, toolOf } from "@/lib/exercises";
import { ACTIVITIES, type Cardio, type Lift, type Log, type Unit, cardioOn, doneText, finished, fromKm, lastTime, lengthUnit, liftOn, loadLog, newLift, restOf, saveEntry, setsDone, setsPlanned, skippedOn, stateOf } from "@/lib/log";
import { DAYS } from "@/lib/plan";
import { type Profile, loadAnswers, toProfile } from "@/lib/profile";
import { type Session, type WorkoutPlan, addExercise, asTrained, askAgain, clearDate, crowded, dateKey, dayToSwitch, editSession, freeDays, freshWeek, leaveMissed, loadWorkout, minutesOf, missedDays, missedToAsk, moveBack, moveClash, moveMissed, movedFrom, movedTo, otherWays, pickFor, removeExercise, replaceWith, restText, saveWorkout, sessionName, sessionOn, setDate, setsText, switchDays, trainedDayBefore, weekOf, weekdayOf } from "@/lib/workout";
import { recordMissed, weekCount } from "@/lib/progress";
import { Icon } from "./Icon";
import { useSession } from "./Session";
import { Results, dayText } from "./WorkoutLog";
import { AddExercise, CardioSheet, EditExercise, SwapExercise } from "./WorkoutSheets";

const names = (muscles: Muscle[]) => new Intl.ListFormat("en-GB").format(muscles.map((m) => MUSCLE_NAME[m].toLowerCase()));
const dayName = (d: Date) => DAYS[weekdayOf(d)];

type MissedProps = { plan: WorkoutPlan; date: Date; today: Date; part: Lift | null; done: (key: string) => boolean; onMove: (to: Date) => void; onLeave: () => void; onDone: () => void };

/** Asks what to do with a missed or unfinished workout. Only rest days left in the same week are offered. */
function MissedAsk({ plan, date, today, part, done, onMove, onLeave, onDone }: MissedProps) {
  const free = freeDays(plan, today, done), name = dayName(date), left = part ? restOf(part) : undefined, did = part ? setsDone(part) : 0, all = part ? setsPlanned(part) : 0;
  return (
    <section className="missed" aria-labelledby="missed-title">
      <h2 id="missed-title">You {part ? "did not finish" : "missed"} {name}’s workout</h2>
      {part ? <p>You did {did} of {all} sets. {free.length ? `Do the other ${all - did} on another day, or count it as done?` : "There is no rest day left this week for the others."}</p> : <p>{sessionName(sessionOn(plan, date)!.muscles)}. {free.length ? "When do you want to do it?" : "There is no rest day left this week to move it to, so it stays as missed."}</p>}
      {free.length > 0 && (
        <ul>
          {free.map((d) => {
            const close = moveClash(plan, date, d, today, done, left);
            return <li key={dateKey(d)}><button type="button" onClick={() => onMove(d)}><strong>{dateKey(d) === dateKey(today) ? "Today" : dayName(d)}</strong><small>{close.length ? `Puts ${names(close)} on two days in a row` : "Good gap between the same muscles"}</small></button></li>;
          })}
        </ul>
      )}
      <div className="missed-more">
        {!part && <button type="button" className="link-btn" onClick={onLeave}>{free.length ? "Leave it as missed" : "OK"}</button>}
        <button type="button" className="link-btn" onClick={onDone}>{part ? "Count it as done" : "I did it"}</button>
        {part && <Link className="link-btn" href={`/workout/log?date=${dateKey(date)}`}>Add more sets</Link>}
      </div>
    </section>
  );
}

type PickerProps = { plan: WorkoutPlan; real: WorkoutPlan; date: Date; isToday: boolean; onBuild: (muscles: Muscle[]) => void; onSwitch: (later: Date, muscles: Muscle[]) => void };

/** "What are you training today?" with the plan's muscles already picked. */
function MusclePicker({ plan, real, date, isToday, onBuild, onSwitch }: PickerProps) {
  const session = sessionOn(plan, date);
  const [picked, setPicked] = useState<Muscle[]>(session?.muscles ?? []);
  const [offer, setOffer] = useState<Date | null>(null);
  const ask = useRef<HTMLDivElement>(null);
  useEffect(() => { if (offer) ask.current?.scrollIntoView({ block: "center" }); }, [offer]);
  const when = isToday ? "today" : `on ${dayName(date)}`;
  const changed = picked.length !== (session?.muscles.length ?? 0) || picked.some((m) => !session?.muscles.includes(m));
  const tired = changed || plan.dates[dateKey(date)] ? trainedDayBefore(real, date, picked) : [];
  const close = offer ? crowded(real, date, offer, picked) : [];
  const pick = (next: Muscle[]) => { setPicked(next); setOffer(null); };
  const build = () => { const later = dayToSwitch(plan, date, picked); if (later) setOffer(later); else onBuild(picked); };

  return (
    <fieldset className="chip-set muscle-pick">
      <legend>What are you training {when}?</legend>
      <p>{session ? "Your plan’s muscles are already picked. Change them if you want something else." : "This is a rest day. Pick muscles if you want to train anyway."}</p>
      <div>
        {MUSCLES.map((m) => (
          <label key={m} className="chip"><input type="checkbox" checked={picked.includes(m)} onChange={() => pick(picked.includes(m) ? picked.filter((x) => x !== m) : [...picked, m])} /><span><Icon name="check" size={18} stroke={2.6} />{MUSCLE_NAME[m]}</span></label>
        ))}
      </div>
      {picked.length > 0 && <button type="button" className="link-btn" onClick={() => pick([])}>Clear all</button>}
      {tired.length > 0 && <p className="tip" role="status">{isToday ? "Yesterday’s workout" : "The workout the day before"} also had {names(tired)}. Muscles usually do better with a day of rest in between. You can still carry on, just go lighter if they feel sore.</p>}
      {offer ? (
        <div className="tip" role="alert" ref={ask}>
          <p><strong>{dayName(offer)} is already {sessionName(sessionOn(plan, offer)!.muscles).toLowerCase()}.</strong> Do you want to switch the two days? {sessionName(session!.muscles)} would move to {dayName(offer)}, this week only.{close.length > 0 && ` That puts ${names(close)} on two days in a row.`}</p>
          <div className="own-actions"><button type="button" className="btn btn-line" onClick={() => onBuild(picked)}>Keep {dayName(offer)} as it is</button><button type="button" className="btn" onClick={() => onSwitch(offer, picked)}>Switch days</button></div>
        </div>
      ) : changed && picked.length > 0 && <button type="button" className="btn btn-wide" onClick={build}>Make this workout</button>}
    </fieldset>
  );
}

type Open = { kind: "swap" | "edit"; id: string } | { kind: "add" } | { kind: "cardio"; entry: Cardio | null } | null;

// The day someone was on when they opened an exercise, so going back shows it again.
let left: { today: string; day: number } | null = null;

export function WorkoutView() {
  const router = useRouter();
  const { version, day: calendarDay } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [today, setToday] = useState<Date | null>(null);
  const [day, setDay] = useState(0);
  const [log, setLog] = useState<Log>({});
  const [unit, setUnit] = useState<Unit>("kg");
  const [open, setOpen] = useState<Open>(null);
  const [before, setBefore] = useState<{ plan: WorkoutPlan | null; what: string; undo?: () => void } | null>(null);
  const [saved, setSaved] = useState(true);
  const opened = useRef("");
  const list = useRef<HTMLElement>(null);
  // On a phone the new workout is below the muscles, so bring it into view.
  const show = () => { if (matchMedia("(max-width: 860px)").matches) requestAnimationFrame(() => list.current?.scrollIntoView()); };

  useEffect(() => {
    const answers = loadAnswers(), p = toProfile(answers), mine = loadWorkout();
    if (!p) { router.replace("/start"); return; }
    if (!mine) { router.replace("/workout/setup"); return; }
    const now = new Date();
    setToday(now);
    if (opened.current !== dateKey(now)) { setDay(left?.today === dateKey(now) ? left.day : weekdayOf(now)); left = null; }
    opened.current = dateKey(now);
    setProfile(p);
    setUnit(answers.weightUnit);
    // Plans from before missed workouts were added start counting today.
    const dated = mine.since ? mine : { ...mine, since: dateKey(now) };
    if (!mine.since) setSaved(saveWorkout(dated));
    setPlan(dated);
    setLog(recordMissed(dated, loadLog(), now));
  }, [router, version, calendarDay]);

  if (!plan || !profile || !today) return <main className="app" aria-busy="true"><h1 className="wide">Workout</h1></main>;

  const setup = { ...plan.setup, goal: profile.goal };
  const week = weekOf(today), date = week[day], now = weekdayOf(today), isToday = day === now;
  const session = sessionOn(plan, date);
  const key = dateKey(date), lift = liftOn(log, key), sets = lift ? setsDone(lift) : 0, state = stateOf(lift), logged = !!lift && state !== "none", cardio = cardioOn(log, key);
  const stateAt = (k: string) => stateOf(liftOn(log, k)), done = (k: string) => stateAt(k) !== "none";
  const missed = missedDays(plan, today, done).map(dateKey), unfinished = week.find((d) => dateKey(d) < dateKey(today) && stateAt(dateKey(d)) === "part" && !plan.missed?.[dateKey(d)]) ?? null, lost = missedToAsk(plan, today, done), ask = lost && unfinished ? (lost < unfinished ? lost : unfinished) : lost ?? unfinished, part = ask && ask === unfinished ? liftOn(log, dateKey(ask)) : null, real = asTrained(plan, today, done), isMissed = missed.includes(key);
  const to = state === "done" || (state === "none" && session) ? null : movedTo(plan, date), from = logged || day < now ? null : movedFrom(plan, date), moved = from ?? (to && dateKey(to) >= dateKey(today) && !done(dateKey(to)) ? date : null);
  /** What to call a day: what happened, or what is still to come. */
  const statusOf = (d: Date) => {
    const k = dateKey(d), s = stateAt(k), t = dateKey(today);
    if (s !== "none") return s === "done" ? "Done" : k === t ? "In progress" : "Unfinished";
    return missed.includes(k) || (k < t && skippedOn(log, k)) ? "Missed" : !sessionOn(plan, d)?.items.length ? "" : k < t ? "Not logged" : k === t ? "Not started" : "Coming up";
  };
  const count = weekCount(plan, log, today);
  const own = plan.dates[dateKey(date)] !== undefined;
  const scope = own ? `${isToday ? "today" : `this ${DAYS[day]}`} only` : `every ${DAYS[day]}`;

  const change = (next: WorkoutPlan, what: string) => { setBefore({ plan, what }); setPlan(next); setSaved(saveWorkout(next)); };
  const edit = (next: Session, what: string) => change(editSession(plan, date, next), what);
  const useInstead = (id: string, e: Exercise) => edit(replaceWith(session!, id, e, setup), `Swapped to ${e.name}, ${scope}.`);
  const keep = (entry: Parameters<typeof saveEntry>[0], what: string) => { const r = saveEntry(entry, key); setLog(r.log); setSaved(r.ok); setBefore({ plan: null, what }); };
  const markDone = (d: Date) => {
    const k = dateKey(d), old = liftOn(log, k), next = { ...finished(old ?? newLift(k, sessionOn(plan, d)!, Date.now(), false)), at: Date.now() };
    const save = (e: Parameters<typeof saveEntry>[0]) => { const r = saveEntry(e, k); setLog(r.log); setSaved(r.ok); };
    save(next);
    setBefore({ plan: null, what: `${dayName(d)}’s workout is done.`, undo: () => save(old ? { ...old, at: Date.now() } : { kind: "gone", id: next.id, at: Date.now() }) });
  };
  const missing = own && session ? session.muscles.filter((m) => !session.items.some((i) => getExercise(i.id)!.main === m)) : [];
  const editing = open?.kind === "edit" ? session?.items.find((i) => i.id === open.id) : undefined;

  return (
    <main className="app">
      <header className="app-head">
        <h1 className="wide">Workout</h1>
        <Link className="btn btn-line btn-small" href="/workout/setup">Change plan</Link>
      </header>

      {ask && <MissedAsk plan={plan} date={ask} today={today} part={part} done={done} onDone={() => { markDone(ask); setDay(weekdayOf(ask)); }}
        onMove={(d) => { change(moveMissed(plan, ask, d, part ? restOf(part) : undefined), `${part ? "The other sets" : `${dayName(ask)}’s workout`} moved to ${dateKey(d) === dateKey(today) ? "today" : dayName(d)}. Your diet plan will match.`); setDay(weekdayOf(d)); }}
        onLeave={() => change(leaveMissed(plan, ask), `${dayName(ask)} stays as missed.`)} />}

      <div className="week-strip" role="group" aria-label="Day of the week">
        {week.map((d, i) => {
          const s = sessionOn(plan, d), status = statusOf(d), look = ({ Done: " is-logged", "In progress": " is-part", Unfinished: " is-part", Missed: " is-missed" } as Record<string, string>)[status] ?? "";
          return (
            <button key={i} type="button" aria-pressed={i === day} aria-label={`${DAYS[i]}${i === now ? ", today" : ""}, ${s ? sessionName(s.muscles) : "rest day"}${status ? `, ${status.toLowerCase()}` : ""}`} className={`${i === now ? "is-today" : ""}${s ? "" : " is-rest"}${look}`} onClick={() => setDay(i)}>
              {DAYS[i].slice(0, 3)}<b>{d.getDate()}</b>
            </button>
          );
        })}
      </div>

      <Link className="week-count" href="/workout/progress"><span>{count.of > 0 ? <><strong>{count.done} of {count.of}</strong> {count.of === 1 ? "workout" : "workouts"} done this week</> : "No workouts planned this week"}<small>See your progress</small></span><Icon name="back" size={20} /></Link>

      {plan.setup.days.length !== profile.gymDays && <p className="tip">You now train {profile.gymDays} {profile.gymDays === 1 ? "day" : "days"} a week, but this plan has {plan.setup.days.length}. <Link href="/workout/setup">Update your plan</Link></p>}

      <div className="plan-grid">
        <section aria-label={`${DAYS[day]} summary`}>
          <h2>{DAYS[day]}</h2>
          <p className="session-name wide">{logged ? sessionName([...new Set(lift.moves.map((m) => getExercise(m.id)!.main))]) : session ? sessionName(session.muscles) : to ? "Moved" : "Rest day"}</p>
          {statusOf(date) && <p className={`day-state ${state === "done" ? "is-done" : ""}`}>{state === "done" && <Icon name="check" size={18} stroke={3} />}{statusOf(date)}</p>}
          {logged ? <p className="day-kcal">{sets === 0 ? "Marked as done, without sets" : `${sets} of ${setsPlanned(lift)} sets done`}{lift.done && lift.minutes > 0 && ` in ${lift.minutes} ${lift.minutes === 1 ? "minute" : "minutes"}`}</p> : session && <p className="day-kcal">{session.items.length} {session.items.length === 1 ? "exercise" : "exercises"}, about {minutesOf(session)} minutes with a warm‑up</p>}
          {to && <p className="day-note">{logged ? "The other sets" : "This workout"} moved to {dayName(to)}.</p>}
          {from && <p className="day-note">Moved here from {dayName(from)}, this week only.</p>}
          {day <= now && (logged || !!session?.items.length) && <Link className={state === "done" ? "btn btn-line btn-wide log-btn" : "btn btn-wide log-btn"} href={`/workout/log?date=${key}`}>{state === "done" ? (sets ? "See or change this log" : "Add the sets you did") : logged ? (isToday ? "Continue workout" : "Add more sets") : isToday ? "Start workout" : "Log this workout"}</Link>}
          {day <= now && state !== "done" && !to && (logged || !!session?.items.length) && <button type="button" className="btn btn-line btn-wide done-btn" onClick={() => markDone(date)}><Icon name="check" size={20} stroke={2.6} />Mark as done</button>}
          {state === "done" && sets === 0 && <button type="button" className="link-btn" onClick={() => keep({ kind: "gone", id: lift!.id, at: Date.now() }, `${DAYS[day]} is no longer marked as done.`)}>I did not do it</button>}
          {isMissed && plan.missed?.[key] === "left" && freeDays(plan, today, done).length > 0 && <button type="button" className="link-btn" onClick={() => { change(askAgain(plan, date), "Choose a new day at the top."); scrollTo(0, 0); }}>Move it to another day</button>}
          {moved && <button type="button" className="link-btn" onClick={() => { change(moveBack(plan, moved), "Choose a new day at the top."); scrollTo(0, 0); }}>Choose another day</button>}
          {own && !logged && !moved && !to && !isMissed && <button type="button" className="link-btn" onClick={() => change(clearDate(plan, date), `${DAYS[day]} is back to your weekly plan.`)}>Go back to the usual {DAYS[day]}</button>}
          {day >= now && !logged && (
            <MusclePicker key={`${dateKey(date)} ${session?.muscles.join()}`} plan={plan} real={real} date={date} isToday={isToday}
              onBuild={(m) => { const s = pickFor(plan, date, m, profile.goal); change(setDate(plan, date, s, today), `${sessionName(s.muscles)} is ready.`); show(); }}
              onSwitch={(later, m) => { change(switchDays(plan, date, later, m, profile.goal), `Switched. ${sessionName(session!.muscles)} is now on ${dayName(later)}.`); show(); }} />
          )}
        </section>

        <section ref={list} aria-label={`${DAYS[day]} exercises`}>
          {logged ? (sets ? <Results lift={lift} unit={unit} /> : <p className="help rest-note">You marked this workout as done. Add your sets if you want them in your record. Until then, weight suggestions use the last sets you logged.</p>) : session ? (
            <>
              <ul className="meals moves">
                {session.items.map((item) => {
                  const last = lastTime(log, item.id, key), e = getExercise(item.id)!, ways = otherWays(setup, session, item.id);
                  return (
                    <li key={item.id}>
                      <Link className="meal" href={`/workout/exercises/${item.id}?from=plan`} onClick={() => { left = { today: dateKey(today), day }; }}><span><small>{MUSCLE_NAME[e.main]}, {TOOL_NAME[toolOf(e)].toLowerCase()}</small><strong>{e.name}</strong><small className="sets">{setsText(item)}</small><small>Rest {restText(item.rest)}{e.needs && `. You need: ${e.needs.toLowerCase()}`}</small>{last && <small>Last time {doneText(last.move, unit)}</small>}<small className="how">How to do it</small></span></Link>
                      <button type="button" className="round" aria-label={`Swap ${e.name}`} onClick={() => setOpen({ kind: "swap", id: item.id })}><Icon name="swap" /></button>
                      <button type="button" className="round" aria-label={`Edit ${e.name}`} onClick={() => setOpen({ kind: "edit", id: item.id })}><Icon name="edit" /></button>
                      {ways.length > 0 && <div className="ways" role="group" aria-label={`Other ways to do ${e.name}`}><span>Or use</span>{ways.map((w) => <button key={w.tool} type="button" aria-label={`${TOOL_NAME[w.tool]}: ${w.e.name}`} onClick={() => useInstead(item.id, w.e)}>{TOOL_NAME[w.tool]}</button>)}</div>}
                    </li>
                  );
                })}
              </ul>
              {session.items.length === 0 && <p className="help">No exercises left here. Add one, or pick muscles again.</p>}
              {missing.length > 0 && <p className="tip">There was no room for {names(missing)} in {plan.setup.minutes} minutes. Add an exercise, or pick fewer muscles.</p>}
              <button type="button" className="btn btn-line btn-wide add-move" onClick={() => setOpen({ kind: "add" })}><Icon name="plus" size={20} />Add an exercise</button>
              <details className="side-notes"><summary>How to do this workout</summary>
                <ol className="steps">
                  <li>Warm up for five minutes, then do one or two light sets of your first exercise.</li>
                  <li>Choose a weight that feels hard by the last reps, while you could still do about two more with good form.</li>
                  <li>When you can do the highest number of reps in every set, go up by the smallest step next time.</li>
                  <li>Stop if you feel sharp pain, chest pain or dizziness, and get medical help if it does not pass.</li>
                </ol>
              </details>
            </>
          ) : to ? <button type="button" className="btn btn-line btn-wide" onClick={() => setDay(weekdayOf(to))}>See {dayName(to)}</button> : <p className="help rest-note">Rest is when your muscles recover and grow. A walk or some light stretching is fine.</p>}

          {day <= now && (
            <section className="cardio" aria-label="Cardio">
              <h2>Cardio</h2>
              {cardio.length > 0 && <ul>{cardio.map((c) => <li key={c.id}><span><strong>{ACTIVITIES[c.activity]}</strong><small>{c.minutes} {c.minutes === 1 ? "minute" : "minutes"}{c.km > 0 && `, ${fromKm(c.km, unit)} ${lengthUnit(unit)}`}</small></span><button type="button" className="round" aria-label={`Edit ${ACTIVITIES[c.activity].toLowerCase()}`} onClick={() => setOpen({ kind: "cardio", entry: c })}><Icon name="edit" /></button></li>)}</ul>}
              <button type="button" className="btn btn-line btn-wide" onClick={() => setOpen({ kind: "cardio", entry: null })}><Icon name="plus" size={20} />Add cardio</button>
            </section>
          )}

          <Link className="week-count library-link" href="/workout/exercises"><span><strong>Exercise library</strong><small>See how to do an exercise and what it works</small></span><Icon name="back" size={20} /></Link>

          <h2 className="week-title">Your week</h2>
          <ul className="week-list">
            {week.map((d, i) => { const s = sessionOn(plan, d), away = s ? null : movedTo(plan, d), status = statusOf(d); return <li key={i}><button type="button" aria-current={i === day ? "true" : undefined} onClick={() => { setDay(i); scrollTo(0, 0); }}><span>{DAYS[i]}</span><b className={s ? "" : "is-off"}>{s ? sessionName(s.muscles) : away ? `Moved to ${dayName(away)}` : "Rest"}{status && status !== "Coming up" && <small>{status}</small>}</b></button></li>; })}
          </ul>
          <button type="button" className="btn btn-line btn-wide" onClick={() => change(freshWeek(plan, setup, today), "Here is a week with different exercises.")}>Make a different week</button>
          <p className="small">This plan is based on the <a href="https://pubmed.ncbi.nlm.nih.gov/41843416/" target="_blank" rel="noreferrer">American College of Sports Medicine’s 2026 advice</a> for healthy adults, with fewer sets for beginners. It is general guidance, not medical advice. Talk to a doctor first if you have an injury or a health condition.</p>
          {!saved && <p className="error">This browser is not letting us save, so your changes will be lost when you close the page.</p>}
        </section>
      </div>

      <div className="toast-slot" role="status">
        {before && <p className="toast"><span>{before.what}</span>{before.plan && <button type="button" onClick={() => { setPlan(before.plan); setSaved(saveWorkout(before.plan!)); setBefore(null); }}>Undo</button>}{before.undo && <button type="button" onClick={() => { before.undo!(); setBefore(null); }}>Undo</button>}<button type="button" aria-label="Dismiss" onClick={() => setBefore(null)}><Icon name="close" size={20} /></button></p>}
      </div>
      {session && open?.kind === "swap" && <SwapExercise setup={setup} session={session} id={open.id} onUse={(e) => useInstead(open.id, e)} onClose={() => setOpen(null)} />}
      {session && open?.kind === "add" && <AddExercise setup={setup} session={session} onAdd={(e) => edit(addExercise(session, e, setup), `Added ${e.name}, ${scope}.`)} onClose={() => setOpen(null)} />}
      {open?.kind === "cardio" && <CardioSheet entry={open.entry} date={key} day={dayText(key)} unit={unit} onClose={() => setOpen(null)} onSave={(c) => keep(c, "Cardio saved.")} onRemove={() => keep({ kind: "gone", id: open.entry!.id, at: Date.now() }, "Cardio deleted.")} />}
      {session && editing && (
        <EditExercise item={editing} where={`This changes ${scope}.`} onClose={() => setOpen(null)}
          onSave={(item) => edit({ ...session, items: session.items.map((i) => (i.id === item.id ? item : i)) }, `Saved, ${scope}.`)}
          onRemove={() => edit(removeExercise(session, editing.id), `Removed ${getExercise(editing.id)!.name}, ${scope}.`)} />
      )}
    </main>
  );
}

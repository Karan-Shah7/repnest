"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Ate, type Entry, type FoodLog, SLOT_NAME, artOf, asBefore, asChange, ateMeal, changeId, eatenOn, fromPlan, keepId, keptOn, loadFood, macrosOf, newFoodId, portionText, putFood, skipId, skippedOn, slotsOn, sumOf, withChange } from "@/lib/food-log";
import { loadMine } from "@/lib/my-recipes";
import { type Day, type Meal, type Slot, kitchen, mealMacros, mealName, mealPortions, slotsFor } from "@/lib/plan";
import { mealNow } from "@/lib/photo";
import { openPlan } from "@/lib/plan-store";
import { type Profile, loadAnswers, toProfile } from "@/lib/profile";
import { outlook, suggestions } from "@/lib/suggest";
import { dateKey, weekOf, weekdayOf } from "@/lib/workout";
import { DishArt } from "./DishArt";
import { AddFood, EditFood } from "./FoodSheet";
import { PhotoSheet } from "./PhotoSheet";
import { Icon } from "./Icon";
import { MacroLine, say } from "./Macros";
import { PlanTabs } from "./PlanTabs";
import { useSession } from "./Session";
import { SuggestCard, SuggestSheet } from "./Suggest";
import { mealArt } from "./SwapSheet";

const toDate = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); };
const shift = (key: string, by: number) => { const d = toDate(key); return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + by)); };

export function FoodLogView() {
  const router = useRouter();
  const { version, day: calendarDay } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [log, setLog] = useState<FoodLog>({});
  const [today, setToday] = useState("");
  const [date, setDate] = useState("");
  const [adding, setAdding] = useState<Slot | null>(null);
  const [photo, setPhoto] = useState<Slot | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [editing, setEditing] = useState<Ate | null>(null);
  const [note, setNote] = useState<{ what: string; undo?: Entry[]; date: string } | null>(null);
  const opened = useRef("");
  // Own recipes can arrive from the account, so a new version means a new kitchen too.
  const k = useMemo(() => profile && kitchen(profile), [profile]);

  useEffect(() => {
    const p = toProfile(loadAnswers());
    if (!p) { router.replace("/start"); return; }
    const now = new Date(), key = dateKey(now), asked = new URLSearchParams(location.search).get("date") ?? "";
    loadMine();
    setDays(openPlan(kitchen(p), now).plan.days);
    setLog(loadFood());
    setProfile(p);
    setToday(key);
    if (!opened.current) setDate(/^\d{4}-\d\d-\d\d$/.test(asked) && dateKey(toDate(asked)) === asked && asked < key ? asked : key);
    else if (opened.current !== key) setDate((d) => (d === opened.current ? key : d));
    opened.current = key;
  }, [router, version, calendarDay]);

  // Only today can still change. Days before are what they were.
  const now = useMemo(() => {
    if (!k || !days.length || !today) return null;
    const i = weekdayOf(toDate(today)), plan = days[i], { day, changed } = withChange(k, plan, log, today), eaten = eatenOn(log, today), at = new Date();
    const o = outlook(k, day, eaten, skippedOn(log, today), at.getHours() * 60 + at.getMinutes());
    const found = eaten.length && (o.far || o.short) ? suggestions(k, days.map((d, j) => (j === i ? day : d)), i, plan, eaten, o) : [];
    const kept = keptOn(log, today);
    // Asked again only after eating something more that matters.
    return { plan, day, changed, o, found, any: eaten.length > 0, kept: kept !== null && Math.abs(sumOf(eaten).kcal - kept) < 100 };
  }, [k, days, log, today]);

  if (!k || !profile || !date) return <main className="app" aria-busy="true"><h1 className="wide">Food log</h1></main>;

  // The plan is made for this week, so older days show only what was logged.
  const when = toDate(date), planned = dateKey(weekOf(when)[0]) === dateKey(weekOf(toDate(today))[0]) ? withChange(k, days[weekdayOf(when)], log, date).day : null;
  const eaten = eatenOn(log, date), usual = slotsFor(profile, !!planned?.training), slots = slotsOn(usual.map((s) => s.slot), eaten);
  const total = sumOf(eaten), t = k.target, left = Math.round(t.kcal) - Math.round(total.kcal);
  const name = date === today ? "Today" : date === shift(today, -1) ? "Yesterday" : when.toLocaleDateString("en-GB", { weekday: "long" });
  const macros = [["Protein", total.protein, t.protein, "--yellow"], ["Carbs", total.carbs, t.carbs, "--teal"], ["Fat", total.fat, t.fat, "--purple"]] as const;

  const put = (entries: Entry[], what: string, undo: Entry[], on = date) => {
    const { log: next, result } = putFood(entries, on);
    if (result === "saved") setLog(next);
    setNote(result === "saved" ? { what, undo, date: on } : { what: result === "full" ? "The food log for these days is full. Delete something first." : "This browser would not save this. Check that storage is not blocked or full.", date: on });
  };
  const gone = (list: Ate[]): Entry[] => list.map((e) => ({ kind: "gone", id: e.id, at: 0 }));
  const eat = (meal: Meal) => { const list = fromPlan(k, meal, date); put(list, `${SLOT_NAME[meal.slot]} added.`, gone(list)); };
  const keep = () => put([{ kind: "kept", id: keepId(date), date, at: 0, kcal: total.kcal }], "Keeping your plan.", [asBefore(log, date, keepId(date))]);
  const skip = (slot: Slot) => put([{ kind: "skipped", id: skipId(date, slot), date, at: 0, slot }], `${SLOT_NAME[slot]} marked as skipped.`, [asBefore(log, date, skipId(date, slot))]);
  const isToday = date === today && !!now, skipped = skippedOn(log, date);
  const go = (by: number) => { setDate(shift(date, by)); setNote(null); };

  return (
    <main className="app">
      <header className="app-head"><h1 className="wide">Food log</h1></header>
      <PlanTabs />
      <div className="day-nav">
        <button type="button" className="round" aria-label="Day before" onClick={() => go(-1)}><Icon name="back" /></button>
        <p aria-live="polite"><strong>{name}</strong><small>{when.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(date.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }) })}</small></p>
        <button type="button" className="round is-next" aria-label="Day after" disabled={date >= today} onClick={() => go(1)}><Icon name="back" /></button>
      </div>

      <div className="plan-grid">
        <section className="day-total" aria-label="Day totals">
          {date === today ? <>
            <p className="day-kcal"><b className="wide">{say(Math.abs(left))}</b> kcal {left < 0 ? "over" : "left"}</p>
            <p className="day-eaten">{say(total.kcal)} eaten, target {say(t.kcal)}</p>
          </> : <>
            <p className="day-kcal"><b className="wide">{say(total.kcal)}</b> kcal eaten</p>
            <p className="day-eaten">{!eaten.length ? "Nothing logged on this day" : !left ? "Exactly your target" : `${say(Math.abs(left))} ${left < 0 ? "over" : "under"} your target of ${say(t.kcal)}`}</p>
          </>}
          <i className="day-bar"><i style={{ width: `${Math.min(100, (total.kcal / t.kcal) * 100)}%` }} /></i>
          <dl className="bars">
            {macros.map(([label, value, goal, color]) => { const rest = Math.round(goal) - Math.round(value); return (
              <div key={label}><dt style={{ color: `var(${color})` }}>{label}</dt><dd><b>{say(value)}</b> of {goal} g<i><i style={{ width: `${Math.min(100, (value / goal) * 100)}%`, background: `var(${color})` }} /></i><small>{say(Math.abs(rest))} g {rest < 0 ? "over" : date === today ? "left" : "under"}</small></dd></div>
            ); })}
          </dl>
          {isToday && now.any && <SuggestCard kitchen={k} day={now.day} outlook={now.o} found={now.found} kept={now.kept} changed={now.changed} onOpen={() => setSuggesting(true)} onKeep={keep}
            onBack={() => put([{ kind: "gone", id: changeId(date), at: 0 }], "Back to your plan.", [asBefore(log, date, changeId(date))])} />}
        </section>

        <div className="food-meals">
          <button type="button" className="btn btn-line btn-wide photo-open" onClick={() => { const at = new Date(); setPhoto(mealNow(slots, at.getHours() * 60 + at.getMinutes())); }}><Icon name="camera" />Add from a photo</button>
          {slots.map((slot) => {
            const here = eaten.filter((e) => e.slot === slot), meal = ateMeal(eaten, slot) ? undefined : planned?.meals.find((m) => m.slot === slot);
            const missed = skipped.includes(slot) && !!meal, state = isToday && meal ? now.o.states[now.day.meals.findIndex((m) => m.slot === slot)] : null;
            return (
              <section key={slot} aria-label={SLOT_NAME[slot]}>
                <header><h2>{SLOT_NAME[slot]}</h2>{here.length > 0 && <span>{say(sumOf(here).kcal)} kcal</span>}
                  <button type="button" className="btn btn-line btn-small" aria-label={`Add food to ${SLOT_NAME[slot].toLowerCase()}`} onClick={() => setAdding(slot)}><Icon name="plus" size={18} stroke={2.6} />Add</button></header>
                {here.length > 0 && <ul>{here.map((e) => (
                  <li key={e.id}><button type="button" className="food-pick" onClick={() => setEditing(e)}><DishArt art={artOf(e.ref)} size={48} /><span><strong>{e.name}</strong><small>{portionText(e)}</small><MacroLine m={macrosOf(e)} />{e.guess && <small>AI estimate</small>}</span><Icon name="edit" size={20} /></button></li>
                ))}</ul>}
                {missed && <p className="help skipped">You skipped this meal. <button type="button" className="link-btn" onClick={() => put([{ kind: "gone", id: skipId(date, slot), at: 0 }], `${SLOT_NAME[slot]} is back in your day.`, [asBefore(log, date, skipId(date, slot))])}>Put it back</button></p>}
                {meal && !missed && (
                  <div className="planned"><DishArt art={mealArt(meal)} size={48} /><span><small>{state === "late" ? "In your plan, not logged yet" : state === "instead" ? "In your plan, replaced by what you logged" : "In your plan"}</small><strong>{mealName(meal)}</strong><small>{mealPortions(meal)}, {say(mealMacros(k, meal).kcal)} kcal</small></span>
                    {state === "late" && <button type="button" className="btn btn-line btn-small" aria-label={`I skipped it: ${SLOT_NAME[slot].toLowerCase()}`} onClick={() => skip(slot)}>I skipped it</button>}
                    <button type="button" className="btn btn-small" aria-label={`I ate this: ${SLOT_NAME[slot].toLowerCase()}`} onClick={() => eat(meal)}>I ate this</button></div>
                )}
                {!meal && !here.length && <p className="help">Nothing logged.</p>}
              </section>
            );
          })}
          <p className="small">Calories and macros are estimates. Tap any food to change its portion. {planned ? <Link href="/plan">See your week plan</Link> : "Your target is the one you have now."}</p>
        </div>
      </div>

      <div className="toast-slot" role="status">
        {note && <p className="toast"><span>{note.what}</span>{note.undo && <button type="button" onClick={() => { const { log: next, result } = putFood(note.undo!, note.date); if (result === "saved") setLog(next); setNote(null); }}>Undo</button>}<button type="button" aria-label="Dismiss" onClick={() => setNote(null)}><Icon name="close" size={20} /></button></p>}
      </div>
      {adding && <AddFood kitchen={k} log={log} slots={slots} slot={adding} onClose={() => setAdding(null)} onPhoto={() => { setPhoto(adding); setAdding(null); }}
        onAdd={(p, slot) => { const now = Date.now(), e: Ate = { ...p, kind: "ate", id: newFoodId(now), date, at: now, slot }; put([e], `${p.name} added to ${SLOT_NAME[slot].toLowerCase()}.`, gone([e])); }} />}
      {photo && <PhotoSheet kitchen={k} log={log} slots={slots} slot={photo} onClose={() => setPhoto(null)}
        onAdd={(foods, slot) => { const now = Date.now(), list = foods.map((p, i): Ate => ({ ...p, kind: "ate", id: newFoodId(now + i), date, at: now, slot })); put(list, `${list.length === 1 ? list[0].name : `${list.length} foods`} added to ${SLOT_NAME[slot].toLowerCase()}.`, gone(list)); }} />}
      {suggesting && isToday && now.found.length > 0 && <SuggestSheet kitchen={k} day={now.day} outlook={now.o} found={now.found} onClose={() => setSuggesting(false)} onKeep={() => { setSuggesting(false); keep(); }}
        onUse={(meals) => { setSuggesting(false); put([asChange(now.plan, log, date, meals)], "Your plan is changed for today.", [asBefore(log, date, changeId(date))]); }} />}
      {editing && <EditFood kitchen={k} log={log} entry={editing} slots={slots} onClose={() => setEditing(null)} onSave={(e) => put([e], `${e.name} changed.`, [editing])} onDelete={() => put(gone([editing]), `${editing.name} deleted.`, [editing])} />}
    </main>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { COMMON, commonMacros, suits } from "@/lib/common-foods";
import { type Ate, type FoodLog, type Portion, type Typed, type TypedErrors, SLOT_NAME, artOf, asPer, fromCommon, macrosOf, portionText, readAmount, readTyped, recent } from "@/lib/food-log";
import { findCommon } from "@/lib/photo";
import type { Kitchen, Slot } from "@/lib/plan";
import { allRecipes, allowed, count, food, stepOf } from "@/lib/recipes";
import { DishArt } from "./DishArt";
import { Estimate } from "./Estimate";
import { Icon } from "./Icon";
import { MacroLine, say } from "./Macros";
import { Sheet } from "./Sheet";

type Found = { key: string; portion: Portion; text: string; also: string; fits: boolean; kind: "food" | "recipe" | "mine" };

/** Everything that can be searched, common foods first. */
function shelf(k: Kitchen): Found[] {
  const { diet, avoid } = k.profile;
  return [
    ...COMMON.map((c): Found => ({ key: `common:${c.id}`, portion: { ...fromCommon(c.id), per: asPer(commonMacros(c)) }, text: c.name.toLowerCase(), also: (c.also ?? "").toLowerCase(), fits: suits(c, diet, avoid), kind: "food" })),
    ...allRecipes().map((r): Found => ({ key: r.id, portion: { name: r.name, unit: r.unit, n: Math.max(1, stepOf(r.id)), per: asPer(k.per(r.id)), ref: r.id }, text: r.name.toLowerCase(), also: `${r.cuisine} ${Object.keys(r.uses).map((id) => `${food(id).name} ${food(id).also ?? ""}`).join(" ")}`.toLowerCase(), fits: allowed(r, diet, avoid), kind: r.mine ? "mine" : "recipe" })),
  ];
}
function search(all: Found[], query: string): Found[] {
  const typed = query.toLowerCase().split(/\s+/).filter(Boolean), plain = findCommon(query)?.id;
  const score = (f: Found) => {
    if (!typed.every((w) => f.text.includes(w) || f.also.includes(w))) return 0;
    const named = typed.every((w) => ` ${f.text}`.includes(` ${w}`));
    return (named ? 8 : typed.every((w) => f.text.includes(w)) ? 4 : 1) + (f.fits ? 2 : 0) + (f.text.startsWith(typed[0]) ? 1 : 0) + (plain && f.key === `common:${plain}` ? 20 : 0); // "milk" is milk before it is milk chocolate
  };
  return all.map((f) => ({ f, s: score(f) })).filter((x) => x.s).sort((a, b) => b.s - a.s).map((x) => x.f);
}

const tidy = (name: string) => name.trim().replace(/\s+/g, " ");
/** Foods that fit a corrected name. Words that many dishes share are left out when the full name finds nothing. */
function similar(all: Found[], name: string, not?: string): Found[] {
  const others = all.filter((f) => f.portion.ref !== not || !not), key = name.toLowerCase().replace(/\b(masala|curry|sabzi|sabji|fry|dry|gravy|homemade|with)\b/g, " ").trim();
  const full = search(others, name);
  return (full.length || !key ? full : search(others, key)).slice(0, 3);
}

export function MealSelect({ slots, value, onChange }: { slots: Slot[]; value: Slot; onChange: (s: Slot) => void }) {
  return <label className="field">Meal<select value={value} onChange={(e) => onChange(e.target.value as Slot)}>{slots.map((s) => <option key={s} value={s}>{SLOT_NAME[s]}</option>)}</select></label>;
}

/** With no meals to choose from, it only asks for the portion. "rename" lets the name be typed over, and offers foods that fit the new name with their own calories. */
export function PortionForm({ start, slots, slot, action, onSave, onDelete, onBack, back = "Choose something else", onSwap, rename }: { start: Portion; slots: Slot[]; slot: Slot; action: (s: Slot) => string; onSave: (p: Portion, s: Slot) => void; onDelete?: () => void; onBack?: () => void; back?: string; onSwap?: () => void; rename?: { kitchen: Kitchen; onPick: (p: Portion) => void } }) {
  const [name, setName] = useState(start.name);
  // The food the calories belong to. An estimate for a new name takes its place.
  const [base, setBase] = useState(start);
  // The new name was only another word for the same food.
  const [same, setSame] = useState("");
  const [undecided, setUndecided] = useState(false);
  const [unnamed, setUnnamed] = useState(false);
  const [grams, setGrams] = useState(!!start.grams);
  const [text, setText] = useState(start.grams && start.g ? String(Math.round(start.n * start.g)) : String(Math.round(start.n * 100) / 100));
  const [meal, setMeal] = useState(slot);
  const [wrong, setWrong] = useState(false);
  const size = grams && base.g ? base.g : 1, n = readAmount(text, size), step = grams ? 10 : 0.5;
  // Keeps the exact amount when nothing was typed, so opening and saving never changes it.
  const move = (by: number) => { const now = Number(text.replace(",", ".")) || 0; setWrong(false); setText(String(Math.max(step, Math.round((now + by) * 100) / 100))); };
  const change = (to: boolean) => { if (to === grams) return; const amount = n ?? 1; setGrams(to); setWrong(false); setText(String(to ? Math.round(amount * base.g!) : Math.round(amount * 100) / 100)); };
  const called = tidy(name), renamed = !!rename && !!called && called.toLowerCase() !== base.name.toLowerCase() && called !== same;
  const all = useMemo(() => (rename ? shelf(rename.kitchen) : []), [rename?.kitchen]);
  const others = useMemo(() => (renamed ? similar(all, called, base.ref) : []), [all, renamed, called, base.ref]);
  const exact = others.find((f) => f.portion.name.toLowerCase() === called.toLowerCase());
  // Half a bowl stays half a bowl. A piece and a bowl cannot be compared, so then it starts at one.
  const choose = (p: Portion) => rename!.onPick(p.unit === base.unit && n !== null ? { ...p, n } : p);
  const unit = grams ? "grams" : count(n && n > 1 ? 2 : 1, base.unit).slice(2);
  return (
    <form className="food-form" noValidate onSubmit={(e) => { e.preventDefault(); if (n === null) return setWrong(true); if (!called) return setUnnamed(true); if (exact) return choose(exact.portion); if (renamed) return setUndecided(true); const { grams: _, ref, ...rest } = base; onSave({ ...rest, ...(ref && called === base.name && { ref }), name: called, n, ...(grams && { grams: true as const }) }, meal); }}>
      {onBack && <button type="button" className="text-link back" onClick={onBack}><Icon name="back" size={20} />{back}</button>}
      {rename ? <label className="field">Name<input autoComplete="off" maxLength={60} value={name} aria-invalid={unnamed} aria-describedby={unnamed ? "no-name" : undefined} onChange={(e) => { setName(e.target.value); setUnnamed(false); setUndecided(false); }} />{unnamed && <span id="no-name" className="error">Enter a name.</span>}</label>
        : <div className="food-top"><DishArt art={artOf(start.ref)} size={62} /><strong>{start.name}</strong></div>}
      {renamed && <div className="tip renamed"><strong role="status">The calories are still for {base.name}</strong>
        {undecided && <p className="error" role="alert">Choose which calories to use for {called}, then save.</p>}
        {others.length > 0 && <><p>If one of these is what you ate, tap it to use its calories.</p><ul>{others.map((f) => <li key={f.key}><button type="button" className="food-pick" onClick={() => choose(f.portion)}><DishArt art={artOf(f.portion.ref)} size={40} /><span><strong>{f.portion.name}</strong><small>{portionText(f.portion)}, {say(macrosOf(f.portion).kcal)} kcal</small>{f.kind !== "food" && <small>{f.kind === "mine" ? "Your recipe" : "Our recipe"}</small>}{!f.fits && <small>Not in your food choices</small>}</span><Icon name="plus" size={20} /></button></li>)}</ul></>}
        {!exact && <Estimate key={called} name={called} diet={rename!.kitchen.profile.diet} unit={base.unit} g={base.g} onDone={(p) => { setBase({ ...p, unit: base.unit }); setUndecided(false); }} />}
        <button type="button" className="btn btn-line btn-wide" onClick={() => { setSame(called); setUndecided(false); }}>Same food, keep the calories</button>
      </div>}
      {!renamed && base.guess && <p className="small guess">AI estimate{rename ? ` for ${base.name}` : ""}. The real calories can be quite different, so change the amount or type the numbers if you know them.</p>}
      {onSwap && <button type="button" className="btn btn-line btn-wide" onClick={onSwap}>This is a different food</button>}
      {base.g && <fieldset className="units"><legend className="sr-only">Measure in</legend>
        {([[false, count(2, base.unit).slice(2)], [true, "Grams"]] as const).map(([v, name]) => <label key={name}><input type="radio" name="measure" checked={grams === v} onChange={() => change(v)} /><span>{name[0].toUpperCase() + name.slice(1)}</span></label>)}
      </fieldset>}
      <div className="amount">
        <button type="button" className="round" aria-label="Less" disabled={n !== null && n * size <= step} onClick={() => move(-step)}><Icon name="minus" /></button>
        <label><span className="sr-only">Amount in {unit}</span><input inputMode="decimal" autoComplete="off" value={text} aria-invalid={wrong} onChange={(e) => { setText(e.target.value); setWrong(false); }} /><small>{unit}</small></label>
        <button type="button" className="round" aria-label="More" disabled={n !== null && n * size + step > 50 * size} onClick={() => move(step)}><Icon name="plus" /></button>
      </div>
      {wrong && <p className="error" role="alert">Enter an amount above 0{grams ? `, up to ${say(50 * size)} grams` : ", up to 50"}.</p>}
      {slots.length > 0 && <MealSelect slots={slots} value={meal} onChange={setMeal} />}
      {onDelete && <button type="button" className="btn btn-line btn-wide btn-delete" onClick={onDelete}><Icon name="bin" size={20} />{slots.length ? "Delete from food log" : "Remove from the list"}</button>}
      <footer><div className="tip" aria-live="polite">{n === null ? "Enter an amount to see the calories." : <MacroLine m={macrosOf({ per: base.per, n })} />}</div><button className="btn btn-wide">{action(meal)}</button></footer>
    </form>
  );
}

const NOTHING: Typed = { name: "", kcal: "", protein: "", carbs: "", fat: "" };
function TypedForm({ slots, slot, name, replace, onSave }: { slots: Slot[]; slot: Slot; name: string; replace?: boolean; onSave: (p: Portion, s: Slot) => void }) {
  const [f, setF] = useState<Typed>({ ...NOTHING, name });
  const [errors, setErrors] = useState<TypedErrors>({});
  const [meal, setMeal] = useState(slot);
  const input = (key: keyof Typed, label: string, more = {}) => (
    <label className="field">{label}<input autoComplete="off" value={f[key]} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `typed-${key}` : undefined} onChange={(e) => { setF({ ...f, [key]: e.target.value }); setErrors({ ...errors, [key]: undefined }); }} {...more} />
      {errors[key] && <span id={`typed-${key}`} className="error">{errors[key]}</span>}</label>
  );
  return (
    <form className="food-form" noValidate onSubmit={(e) => { e.preventDefault(); const { food, errors } = readTyped(f); setErrors(errors); if (food) onSave(food, meal); else requestAnimationFrame(() => document.querySelector<HTMLElement>(".food-form [aria-invalid=true]")?.focus()); }}>
      <p className="help">Copy these from a packet or menu, for the whole amount you ate.</p>
      {input("name", "What did you eat?", { maxLength: 80 })}
      {input("kcal", "Calories", { inputMode: "decimal" })}
      <div className="three">{input("protein", "Protein, g", { inputMode: "decimal", placeholder: "Optional" })}{input("carbs", "Carbs, g", { inputMode: "decimal", placeholder: "Optional" })}{input("fat", "Fat, g", { inputMode: "decimal", placeholder: "Optional" })}</div>
      <p className="small">Anything left empty counts as 0 in your day.</p>
      {slots.length > 0 && <MealSelect slots={slots} value={meal} onChange={setMeal} />}
      <footer><button className="btn btn-wide">{slots.length && !replace ? `Add to ${SLOT_NAME[meal].toLowerCase()}` : "Use this food"}</button></footer>
    </form>
  );
}

/** Search and typed numbers, for choosing one food. */
export function FindFood({ kitchen: k, log, slots, slot, replace, onPick, onType, onBack }: { kitchen: Kitchen; log: FoodLog; slots: Slot[]; slot: Slot; /** Choosing a food in place of another one. */ replace?: boolean; onPick: (p: Portion) => void; onType: (p: Portion, s: Slot) => void; onBack?: () => void }) {
  const [way, setWay] = useState<"find" | "type">("find");
  const [query, setQuery] = useState("");
  const [most, setMost] = useState(30);
  const all = useMemo(() => shelf(k), [k]);
  const lately = useMemo(() => recent(log), [log]);
  const typed = query.trim(), found = useMemo(() => (typed ? search(all, typed) : all.filter((f) => f.fits && f.kind !== "recipe")), [all, typed]);

  const row = (p: Portion, key: string, note?: string) => (
    <li key={key}><button type="button" className="food-pick" onClick={() => onPick(p)}><DishArt art={artOf(p.ref)} size={48} /><span><strong>{p.name}</strong><small>{portionText(p)}, {say(macrosOf(p).kcal)} kcal</small>{note && <small>{note}</small>}</span><Icon name="plus" size={22} /></button></li>
  );
  const note = (f: Found) => [f.kind === "mine" ? "Your recipe" : f.kind === "recipe" ? "Our recipe" : "", f.fits ? "" : "Not in your food choices"].filter(Boolean).join(". ");

  return (
          <>
            {onBack && <button type="button" className="text-link back" onClick={onBack}><Icon name="back" size={20} />Back</button>}
            <fieldset className="units show-tabs"><legend className="sr-only">How to add</legend>
              {([["find", "Find a food"], ["type", "Type numbers"]] as const).map(([id, name]) => <label key={id}><input type="radio" name="way" checked={way === id} onChange={() => setWay(id)} /><span>{name}</span></label>)}
            </fieldset>
            {way === "type" ? <TypedForm slots={slots} slot={slot} name={typed} replace={replace} onSave={onType} /> : (
              <div className="food-find">
                <label className="search"><Icon name="search" size={20} /><span className="sr-only">Search foods and recipes</span><input type="search" maxLength={60} value={query} placeholder="Try chai, dosa or paneer" onChange={(e) => { setQuery(e.target.value); setMost(30); }} /></label>
                {!typed && lately.length > 0 && <><h3>Eaten lately</h3><ul>{lately.map((p, i) => row(p, `r${i}`))}</ul></>}
                {!typed && <h3>Common foods</h3>}
                <p className="sr-only" role="status">{typed ? `${found.length} found` : ""}</p>
                <ul>{found.slice(0, most).map((f) => row(f.portion, f.key, note(f)))}</ul>
                {found.length > most && <button type="button" className="btn btn-line btn-wide" onClick={() => setMost(most + 40)}>Show more</button>}
                {typed && !found.length && <p className="help">Nothing matches “{typed}”.</p>}
                {typed.length > 1 && !found.some((f) => f.text === typed.toLowerCase()) && <Estimate key={typed} name={tidy(typed)} diet={k.profile.diet} label onDone={onPick} />}
                {typed && <button type="button" className="btn btn-line btn-wide" onClick={() => setWay("type")}>Type the numbers yourself</button>}
                <p className="small">Portions and calories are estimates for a usual serving. If you have a food allergy, check every ingredient yourself.</p>
              </div>
            )}
          </>
  );
}

export function AddFood({ kitchen, log, slots, slot, onAdd, onPhoto, onClose }: { kitchen: Kitchen; log: FoodLog; slots: Slot[]; slot: Slot; onAdd: (p: Portion, s: Slot) => void; onPhoto: () => void; onClose: () => void }) {
  const [picked, setPicked] = useState<Portion | null>(null);
  // Each step starts at its title, for keyboards and screen readers.
  useEffect(() => { if (picked) { const title = document.getElementById("sheet-title"); title?.focus({ preventScroll: true }); title?.closest("dialog")?.scrollTo(0, 0); } }, [picked]);
  return (
    <Sheet title={`Add to ${SLOT_NAME[slot].toLowerCase()}`} onClose={onClose}>
      {(close) => {
        const add = (p: Portion, s: Slot) => { onAdd(p, s); close(); };
        // Kept in place while a portion is chosen, so going back finds the same search.
        return <>
          {picked && <PortionForm key={picked.ref ?? picked.name} start={picked} slots={slots} slot={slot} action={(s) => `Add to ${SLOT_NAME[s].toLowerCase()}`} onSave={add} onBack={() => setPicked(null)} />}
          <div hidden={!!picked}>
            <button type="button" className="btn btn-line btn-wide" onClick={onPhoto}><Icon name="camera" />Add from a photo</button>
            <FindFood kitchen={kitchen} log={log} slots={slots} slot={slot} onPick={setPicked} onType={add} />
          </div>
        </>;
      }}
    </Sheet>
  );
}

export function EditFood({ kitchen, log, entry, slots, onSave, onDelete, onClose }: { kitchen: Kitchen; log: FoodLog; entry: Ate; slots: Slot[]; onSave: (e: Ate) => void; onDelete: () => void; onClose: () => void }) {
  const [step, setStep] = useState<"portion" | "find" | Portion>("portion");
  const first = useRef(true);
  // Each step starts at its title, for keyboards and screen readers.
  useEffect(() => { if (first.current) { first.current = false; return; } const title = document.getElementById("sheet-title"); title?.focus({ preventScroll: true }); title?.closest("dialog")?.scrollTo(0, 0); }, [step]);
  return (
    <Sheet title={step === "portion" ? "Change this food" : "Choose the right food"} onClose={onClose}>
      {(close) => {
        // The new food takes the old one's place, so the day and the planned meal it belongs to stay the same.
        const swap = (p: Portion, slot: Slot) => { const { kind, id, date, at, plan } = entry; onSave({ ...p, kind, id, date, at, slot, ...(plan && { plan }) }); close(); };
        return <>
          {step === "portion" && <PortionForm start={entry} slots={slots} slot={entry.slot} action={() => "Save"} onSwap={() => setStep("find")} onDelete={() => { onDelete(); close(); }}
            onSave={(p, slot) => { const { grams: _, ...rest } = entry; onSave({ ...rest, n: p.n, slot, ...(p.grams && { grams: true as const }) }); close(); }} />}
          {typeof step === "object" && <PortionForm key={step.ref ?? step.name} start={step} slots={slots} slot={entry.slot} action={() => "Use this food"} onSave={swap} onBack={() => setStep("find")} />}
          {/* Kept in place while a portion is chosen, so going back finds the same search. */}
          {step !== "portion" && <div hidden={step !== "find"}><FindFood kitchen={kitchen} log={log} slots={slots} slot={entry.slot} replace onPick={(p) => setStep(p.unit === entry.unit ? { ...p, n: entry.n } : p)} onType={swap} onBack={() => setStep("portion")} /></div>}
        </>;
      }}
    </Sheet>
  );
}

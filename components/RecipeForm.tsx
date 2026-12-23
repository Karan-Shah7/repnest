"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { FOODS, type FoodId } from "@/lib/foods";
import { EMPTY_FORM, type Errors, type Form, type Row, UNITS, check, gramsOf, loadMine, looksOff, newId, preview, saveMine, toForm, toRecipe } from "@/lib/my-recipes";
import { food } from "@/lib/recipes";
import { Icon } from "./Icon";
import { useDemo } from "./Demo";
import { MacroLine } from "./Macros";
import { useSession } from "./Session";

const LIST = (Object.keys(FOODS) as FoodId[]).map((id) => ({ id, name: food(id).name, text: `${food(id).name} ${food(id).also ?? ""}`.toLowerCase() }));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function RecipeForm() {
  const router = useRouter();
  const { status } = useSession();
  const demo = useDemo();
  const id = useSearchParams().get("id");
  const [f, setF] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState("");
  const [find, setFind] = useState("");
  const dirty = useRef(false);
  const lastAdded = useRef<HTMLInputElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const old = id ? loadMine().find((r) => r.id === id) : undefined;
    if (id && !old) router.replace("/recipes?show=mine");
    else setF(old ? toForm(old) : EMPTY_FORM);
  }, [id, router]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, []);

  if (!f) return <main className="app" aria-busy="true" />;

  const set = (change: Partial<Form>) => {
    dirty.current = true;
    const next = { ...f, ...change };
    setF(next);
    // Once a problem has been shown, clear it as soon as it is fixed.
    if (Object.keys(errors).length) { const still = check(next); setErrors(Object.fromEntries(Object.entries(errors).filter(([key]) => still[key as keyof Form]))); }
  };
  const setRow = (i: number, change: Partial<Row>) => set({ rows: f.rows.map((r, j) => (j === i ? { ...r, ...change } : r)) });
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const wrong = check(f);
    setErrors(wrong);
    if (Object.keys(wrong).length) {
      setTimeout(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true], [data-bad] input")?.focus());
      return;
    }
    const recipe = toRecipe(f, id ?? newId());
    const list = loadMine();
    if (!recipe || !saveMine(id ? list.map((r) => (r.id === id ? recipe : r)) : [recipe, ...list])) {
      setFailed("This browser would not save your recipe. Check that storage is not blocked or full, then try again.");
      return;
    }
    dirty.current = false;
    router.push(`/recipes/mine?id=${recipe.id}`);
  };

  const typed = find.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = typed.length ? LIST.filter((x) => typed.every((w) => x.text.includes(w)) && !f.rows.some((r) => r.food === x.id))
    .sort((a, b) => Number(b.name.startsWith(typed[0])) - Number(a.name.startsWith(typed[0]))).slice(0, 6) : [];
  const addFood = (x: FoodId) => {
    set({ rows: [...f.rows, { food: x, amount: "", by: food(x).one ? "one" : "g" }] });
    setFind("");
    setTimeout(() => lastAdded.current?.focus());
  };

  const m = preview(f);
  const problem = (key: keyof Form) => errors[key] && <span className="error" id={`${key}-error`}>{errors[key]}</span>;
  const input = (key: "name" | "makes" | "season" | "kcal" | "protein" | "carbs" | "fat" | "mins" | "source", label: string, more: { hint?: string; placeholder?: string; decimal?: boolean; max?: number } = {}) => (
    <label className="field">{label}{more.hint && <small>{more.hint}</small>}
      <input type="text" value={f[key]} maxLength={more.max ?? 80} placeholder={more.placeholder} inputMode={more.decimal ? "decimal" : key === "source" ? "url" : undefined} autoComplete="off"
        aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${key}-error` : undefined} onChange={(e) => set({ [key]: e.target.value })} />
      {problem(key)}
    </label>
  );
  const chips = (key: "slots" | "sides", legend: string, hint: string, options: [string, string][]) => (
    <fieldset className="chip-set" data-bad={errors[key] ? "" : undefined}><legend>{legend}</legend><p>{hint}</p>
      <div>{options.map(([code, name]) => (
        <label key={code} className="chip"><input type="checkbox" checked={(f[key] as string[]).includes(code)} onChange={() => set({ [key]: toggle(f[key] as string[], code) } as Partial<Form>)} /><span><Icon name="check" size={18} stroke={2.6} />{name}</span></label>
      ))}</div>{problem(key)}
    </fieldset>
  );
  const radio = <K extends "diet" | "mode">(key: K, options: [Form[K], string][]): ReactNode => options.map(([value, name]) => (
    <label key={value} className={key === "diet" ? "chip" : undefined}><input type="radio" name={key} checked={f[key] === value} onChange={() => set({ [key]: value } as Partial<Form>)} /><span>{name}</span></label>
  ));

  return (
    <main className="app recipe-form">
      <h1 className="wide">{id ? "Edit recipe" : "Add a recipe"}</h1>
      <form ref={form} onSubmit={submit} noValidate>
        {input("name", "Recipe name", { placeholder: "Mum’s dal" })}
        <fieldset className="chip-set" data-bad={errors.diet ? "" : undefined}><legend>What kind of dish is it?</legend><div>{radio("diet", [["veg", "Pure veg"], ["egg", "Contains egg"], ["nonveg", "Non-veg"]])}</div>{problem("diet")}</fieldset>
        {chips("slots", "When would you eat it?", "Your plan offers it as a swap at these times.", [["B", "Breakfast"], ["M", "Lunch or dinner"], ["P", "Before a workout"], ["W", "After a workout or snack"]])}
        <div className="two">
          {input("makes", "It makes", { placeholder: "4", decimal: true, max: 5 })}
          <label className="field">Counted in<select value={f.unit} onChange={(e) => set({ unit: e.target.value })}>{UNITS.map((u) => <option key={u} value={u}>{capital(u === "glass" ? "glasses" : u === "sandwich" ? "sandwiches" : `${u}s`)}</option>)}</select></label>
        </div>

        <section className="nutrition">
          <h2>Calories and macros</h2>
          <fieldset className="units"><legend className="sr-only">How to get the numbers</legend>{radio("mode", [["ingredients", "Work it out"], ["typed", "Type them in"]])}</fieldset>
          {f.mode === "ingredients" ? (
            <>
              <p className="help">Add everything that goes into the whole recipe. Weigh rice, dal and beans dry, and vegetables raw.</p>
              <ul className="rows">
                {f.rows.map((r, i) => {
                  const one = food(r.food).one;
                  return (
                    <li key={r.food}>
                      <span>{capital(food(r.food).name)}</span>
                      <input ref={i === f.rows.length - 1 ? lastAdded : undefined} type="text" inputMode="decimal" maxLength={6} value={r.amount} aria-label={`Amount of ${food(r.food).name}`} aria-invalid={!!errors.rows && !(gramsOf(r) > 0)}
                        onChange={(e) => setRow(i, { amount: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search.current?.focus(); } }} />
                      {one ? <select value={r.by} aria-label={`Measure for ${food(r.food).name}`} onChange={(e) => setRow(i, { by: e.target.value as Row["by"] })}><option value="g">g</option><option value="one">{one[1].replace(/^medium .*/, "medium")}</option></select> : <em>g</em>}
                      <button type="button" className="round" aria-label={`Remove ${food(r.food).name}`} onClick={() => { set({ rows: f.rows.filter((_, j) => j !== i) }); search.current?.focus(); }}><Icon name="close" size={20} /></button>
                    </li>
                  );
                })}
              </ul>
              <label className="search"><span className="sr-only">Find an ingredient to add</span><Icon name="search" />
                <input ref={search} type="search" placeholder="Find an ingredient to add" autoComplete="off" value={find} aria-invalid={!!errors.rows && !f.rows.length} onChange={(e) => setFind(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (matches[0]) addFood(matches[0].id); } }} />
              </label>
              {typed.length > 0 && (matches.length ? <ul className="matches">{matches.map((x) => <li key={x.id}><button type="button" onClick={() => addFood(x.id)}><Icon name="plus" size={20} />{capital(x.name)}</button></li>)}</ul>
                : <p className="help" role="status">We do not have that one. Try another name, use the closest match, or choose Type them in.</p>)}
              {problem("rows")}
              {input("season", "Spices and herbs", { hint: "Not counted, because they add almost no calories", placeholder: "Cumin, turmeric, salt", max: 500 })}
            </>
          ) : (
            <>
              <p className="help">Enter the numbers for 1 {f.unit}, for example from a packet or another app.</p>
              <div className="four">{input("kcal", "Calories", { decimal: true, max: 6 })}{input("protein", "Protein, g", { decimal: true, max: 6 })}{input("carbs", "Carbs, g", { decimal: true, max: 6 })}{input("fat", "Fat, g", { decimal: true, max: 6 })}</div>
              {looksOff(f) && <p className="tip">These calories do not match the protein, carbs and fat. You can still save, but check for a typing slip.</p>}
              <label className="field">Ingredients<small>One on each line. We check these against your allergies.</small><textarea rows={5} maxLength={2000} value={f.extra} onChange={(e) => set({ extra: e.target.value })} /></label>
            </>
          )}
          {m && m.kcal >= 1 && <p className="tip" role="status"><strong>1 {f.unit}</strong><MacroLine m={m} /></p>}
        </section>

        {f.slots.some((s) => s !== "P") && chips("sides", "What do you eat it with?", "We add this next to it in your plan. Leave empty if it is a full meal.", [["r", "Roti"], ["c", "Rice"], ["b", "Bread"]])}
        <label className="field">Method<small>Put each step on its own line</small><textarea rows={6} maxLength={12000} value={f.steps} onChange={(e) => set({ steps: e.target.value })} /></label>
        <div className="two">{input("mins", "Time in minutes", { placeholder: "30", decimal: true, max: 4 })}{input("source", "Link", { placeholder: "Web address", max: 500 })}</div>

        <div>
          {Object.keys(errors).length > 0 && <p className="error" role="alert">Fix the {Object.keys(errors).length === 1 ? "problem" : `${Object.keys(errors).length} problems`} marked above, then save again.</p>}
          {failed && <p className="error" role="alert">{failed}</p>}
          <div className="own-actions"><button type="button" className="btn btn-line" onClick={() => { dirty.current = false; router.push(id ? `/recipes/mine?id=${id}` : "/recipes?show=mine"); }}>Cancel</button><button className="btn">Save recipe</button></div>
          <p className="small">{demo ? "This is the demo, so your recipe disappears when you leave it." : status === "in" ? "Your recipe is saved to your account, so you can open it on any device." : "Your recipe is saved in this browser. Log in to keep it on every device."}</p>
        </div>
      </form>
    </main>
  );
}

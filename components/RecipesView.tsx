"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { type MyRecipe, loadMine } from "@/lib/my-recipes";
import { type Diet, type Profile, loadAnswers, toProfile } from "@/lib/profile";
import { RECIPES, type Recipe, type SlotCode, allowed, food, perUnit, recipeHref } from "@/lib/recipes";
import { DishArt } from "./DishArt";
import { Icon } from "./Icon";
import { MacroLine } from "./Macros";
import { useSession } from "./Session";

const DIETS: [Diet | "all", string][] = [["all", "All"], ["veg", "Pure veg"], ["egg", "Egg"], ["nonveg", "Non-veg"]];
const SLOTS: [SlotCode | "all", string][] = [["all", "Any time"], ["B", "Breakfast"], ["M", "Lunch and dinner"], ["P", "Pre-workout"], ["W", "Post-workout"]];
const text = (r: Recipe) => [r.name, r.cuisine, r.season, r.extra ?? "", ...Object.keys(r.uses).map((id) => `${food(id).name} ${food(id).also ?? ""}`)].join(" ").toLowerCase();
const entry = (r: Recipe) => ({ r, text: text(r), m: perUnit(r.id) });
const LIST = RECIPES.map(entry);

export function RecipesView() {
  const { version } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [diet, setDiet] = useState<Diet | "all">("all");
  const [slot, setSlot] = useState<SlotCode | "all">("all");
  const [mine, setMine] = useState(false);
  const [query, setQuery] = useState("");
  const [own, setOwn] = useState<MyRecipe[] | null>(null);
  const [show, setShow] = useState<"all" | "mine">("all");
  useEffect(() => {
    setOwn(loadMine());
    if (new URLSearchParams(location.search).get("show") === "mine") setShow("mine");
    const p = toProfile(loadAnswers()); if (p) { setProfile(p); setMine(true); }
  }, [version]);
  const pick = (to: "all" | "mine") => { setShow(to); history.replaceState(null, "", to === "mine" ? "/recipes?show=mine" : "/recipes"); };

  const found = useMemo(() => {
    const typed = query.toLowerCase().split(/\s+/).filter(Boolean);
    const yours = (own ?? []).map(entry);
    if (show === "mine") return yours.filter(({ text }) => typed.every((w) => text.includes(w)));
    return [...yours, ...LIST].filter(({ r, text }) => (diet === "all" || r.diet === diet) && (slot === "all" || r.slots.includes(slot)) &&
      typed.every((w) => text.includes(w)) && (!mine || !profile || allowed(r, profile.diet, profile.avoid)));
  }, [diet, slot, query, mine, profile, own, show]);

  const chips = <T extends string>(name: string, options: [T, string][], value: T, set: (v: T) => void) => (
    <fieldset className="filter"><legend className="sr-only">{name}</legend>
      {options.map(([id, label]) => <label key={id} className="chip"><input type="radio" name={name} checked={value === id} onChange={() => set(id)} /><span>{label}</span></label>)}
    </fieldset>
  );

  return (
    <main className="app">
      <header className="app-head"><h1 className="wide">Recipes</h1>{!(show === "mine" && own?.length === 0) && <Link className="btn btn-small" href="/recipes/new"><Icon name="plus" size={18} stroke={2.6} />Add a recipe</Link>}</header>
      <fieldset className="units show-tabs"><legend className="sr-only">Which recipes</legend>
        {([["all", "All recipes"], ["mine", "My recipes"]] as const).map(([id, name]) => <label key={id}><input type="radio" name="show" checked={show === id} onChange={() => pick(id)} /><span>{name}</span></label>)}
      </fieldset>
      {show === "mine" && own?.length === 0 ? (
        <div className="empty"><h2>Keep your own dishes here</h2><p className="help">Add a family recipe once and look it up any time. We work out its calories, offer it as a swap and let you add it to your diet plan.</p><Link className="btn" href="/recipes/new">Add your first recipe</Link></div>
      ) : <>
      <label className="search"><span className="sr-only">Search recipes</span><Icon name="search" /><input type="search" placeholder="Search a dish or ingredient" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      {show === "all" && <>{chips("Meal", SLOTS, slot, setSlot)}
      {chips("Diet", DIETS, diet, setDiet)}
      {profile && <label className="switch"><span><strong>Only what I can eat</strong><small>Uses the food choices you gave us</small></span><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /><i /></label>}</>}
      <p className="found" role="status">{found.length} {found.length === 1 ? "recipe" : "recipes"}. Nutrition is for the amount shown.</p>
      {found.length === 0 && <p className="help">No recipe matches. Try fewer words or another filter.</p>}
      <ul className="recipe-list">
        {found.map(({ r, m }) => (
          <li key={r.id}><Link className="meal" href={recipeHref(r.id)}><DishArt art={r.art} /><span><strong>{r.name}</strong>{r.mine && show === "all" && <em className="yours">Your recipe</em>}<small>1 {r.unit}{r.mins > 0 && `, ${r.mins} min`}</small><MacroLine m={m} /></span></Link></li>
        ))}
      </ul>
      </>}
    </main>
  );
}

"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { loadMine } from "@/lib/my-recipes";
import { type Profile, loadAnswers, toProfile } from "@/lib/profile";
import { NONE, add, count, getRecipe, perUnit, shopping, stepOf } from "@/lib/recipes";
import { AddToPlan } from "./AddToPlan";
import { DishArt } from "./DishArt";
import { Icon } from "./Icon";
import { say } from "./Macros";

const DIET = { veg: "Pure veg", egg: "Contains egg", nonveg: "Non-veg" };

export function RecipeView({ id, method, own }: { id: string; method: { source: string; steps: string[] }; own?: ReactNode }) {
  const recipe = getRecipe(id)!;
  const step = stepOf(id);
  const asked = Number(useSearchParams().get("n"));
  const start = asked >= step && asked <= 20 && Number.isInteger(asked / step) ? asked : Math.max(step, 1, recipe.min);
  const [n, setN] = useState(start);
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => { loadMine(); setProfile(toProfile(loadAnswers())); }, []);

  const avoid = profile?.avoid ?? [];
  const plain = avoid.includes("onion-garlic");
  const m = add(NONE, perUnit(id, avoid), n);
  const site = method.source && new URL(method.source).hostname.replace("www.", "");
  const change = (by: number) => setN((v) => Math.min(20, Math.max(step, v + by)));

  return (
    <main className="app">
      <Link className="text-link back" href={asked ? "/plan" : recipe.mine ? "/recipes?show=mine" : "/recipes"}><Icon name="back" size={20} />{asked ? "Diet plan" : recipe.mine ? "My recipes" : "All recipes"}</Link>
      <div className="recipe-grid">
        <section>
          <div className="recipe-top"><DishArt art={recipe.art} size={112} /><div><h1 className="wide">{recipe.name}</h1><p className="help">{DIET[recipe.diet]}, {recipe.mine ? "your recipe" : recipe.cuisine}{recipe.mins > 0 && `, ${recipe.mins} min${recipe.mine ? "" : " plus any soaking"}`}</p></div></div>
          <div className="amount">
            <button type="button" className="round" aria-label="Less" disabled={n <= step} onClick={() => change(-step)}><Icon name="minus" /></button>
            <p aria-live="polite"><b>{count(n, recipe.unit)}</b><small>Full recipe makes {count(recipe.serves, recipe.unit)}</small></p>
            <button type="button" className="round" aria-label="More" disabled={n >= 20} onClick={() => change(step)}><Icon name="plus" /></button>
          </div>
          <dl className="macro-cards four">
            <div><dt>Calories</dt><dd>{say(m.kcal)}</dd></div>
            <div><dt style={{ color: "var(--yellow)" }}>Protein</dt><dd>{say(m.protein)} g</dd></div>
            <div><dt style={{ color: "var(--teal)" }}>Carbs</dt><dd>{say(m.carbs)} g</dd></div>
            <div><dt style={{ color: "var(--purple)" }}>Fat</dt><dd>{say(m.fat)} g</dd></div>
          </dl>
          <AddToPlan id={id} profile={profile} />
          {own}
          <h2>Ingredients</h2>
          {recipe.per && <p className="help">{recipe.extra ? "As you typed them. These do not change with the portion." : "You have not added any."}</p>}
          <ul className="ingredients">
            {recipe.extra?.split(/\r?\n/).filter((x) => x.trim()).map((x, i) => <li key={i}><span>{x}</span></li>)}
            {shopping(recipe, n, avoid).map((x) => <li key={x.id}><span>{x.name}</span><b>{x.grams}{x.about && <small>{x.about}</small>}</b></li>)}
          </ul>
          {recipe.season && <p className="help">Spices and herbs: {recipe.season.replace(/\.$/, "")}.</p>}
          {plain && !recipe.per && <p className="tip">Shown without onion and garlic, as you asked. Leave them out of the steps too, and add a pinch of hing or extra ginger for flavour.</p>}
          {avoid.includes("gluten") && /hing/.test(recipe.season) && <p className="tip">Most hing is mixed with wheat flour. Choose one labelled gluten-free.</p>}
        </section>
        <section>
          <h2>Method</h2>
          {method.steps.length ? <ol className="steps">{method.steps.map((s, i) => <li key={i}>{s}</li>)}</ol> : <p className="help">You have not added any steps.</p>}
          {site && <p className="source">{recipe.mine ? "From " : "Based on the recipe at "}<a href={method.source} target="_blank" rel="noopener noreferrer">{site}<span className="sr-only"> (opens in a new tab)</span></a>.{!recipe.mine && " We shortened the steps and set our own portions, so see the original for photos and detail."}</p>}
          <p className="small">{recipe.per ? "These are the numbers you entered." : "Nutrition is an estimate worked out from the ingredient weights, mostly with figures from the USDA food database."} If you have an allergy, check every label.</p>
        </section>
      </div>
    </main>
  );
}

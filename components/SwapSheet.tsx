"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { type Day, type Kitchen, type Meal, mealName, mealPortions, swapsFor } from "@/lib/plan";
import { getRecipe, getSide } from "@/lib/recipes";
import { DishArt } from "./DishArt";
import { Icon } from "./Icon";
import { MacroLine, say } from "./Macros";

export const mealArt = (meal: Meal) => getRecipe(meal.items[0]?.id)?.art ?? getSide(meal.items[0]?.id)?.art ?? "snack:#a9a9b3";

type Props = { kitchen: Kitchen; days: Day[]; day: number; meal: number; label: string; onUse: (meal: Meal) => void; onClose: () => void };

export function SwapSheet({ kitchen, days, day, meal, label, onUse, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState(0);
  const swaps = useMemo(() => swapsFor(kitchen, days, day, meal, 12), [kitchen, days, day, meal]);
  const shown = all ? swaps : swaps.slice(0, 5);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);

  const change = (n: number) => (Math.abs(n) < 5 ? "Day stays on target" : `Day ends ${say(Math.abs(n))} kcal ${n > 0 ? "over" : "under"}`);

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="swap-title" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}>
      <form method="dialog" onSubmit={() => { const s = swaps[picked]; if (s) onUse(s.meal); }}>
        <header>
          <h2 id="swap-title" className="wide">Swap {label.toLowerCase()}</h2>
          <button type="button" className="round" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="close" /></button>
        </header>
        {swaps.length === 0 ? <p className="help">Nothing else fits your food choices here. You can change them in My target.</p> : (
          <>
            <p className="help">Portions are already set to suit your day. Now: {mealName(days[day].meals[meal])}.</p>
            <fieldset>
              <legend className="sr-only">Choose a meal</legend>
              {shown.map((s, i) => (
                <label key={s.meal.items[0].id} className="swap-row">
                  <input type="radio" name="swap" checked={picked === i} onChange={() => setPicked(i)} />
                  <DishArt art={mealArt(s.meal)} size={62} />
                  <span><strong>{mealName(s.meal)}</strong>{getRecipe(s.meal.items[0].id)?.mine && <em className="yours">Your recipe</em>}<small>{mealPortions(s.meal)}</small><MacroLine m={s.macros} /><small>{change(s.change)}</small></span>
                  <i />
                </label>
              ))}
            </fieldset>
            {!all && swaps.length > 5 && <button type="button" className="btn btn-line btn-wide" onClick={() => setAll(true)}>Show more</button>}
            <footer><button className="btn btn-wide">Use this meal</button></footer>
          </>
        )}
      </form>
    </dialog>
  );
}

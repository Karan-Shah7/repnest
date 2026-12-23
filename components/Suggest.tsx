"use client";

import { useState } from "react";
import { SLOT_NAME } from "@/lib/food-log";
import { type Day, type Kitchen, type Meal, mealMacros, mealName, mealPortions } from "@/lib/plan";
import type { Outlook, Suggestion } from "@/lib/suggest";
import { DishArt } from "./DishArt";
import { MacroLine, say } from "./Macros";
import { Sheet } from "./Sheet";
import { mealArt } from "./SwapSheet";

const round = (n: number) => say(Math.round(Math.abs(n) / 10) * 10);
/** "about 310 kcal over", or "on target" when it is close enough. */
const ending = (off: number, target: number) => (Math.abs(off) <= Math.max(60, target * 0.03) ? "on target" : `about ${round(off)} kcal ${off > 0 ? "over" : "under"}`);
const names = (list: string[]) => new Intl.ListFormat("en-GB").format(list);

type CardProps = { kitchen: Kitchen; day: Day; outlook: Outlook; found: Suggestion[]; kept: boolean; changed: boolean; onOpen: () => void; onKeep: () => void; onBack: () => void };
export function SuggestCard({ kitchen: k, day, outlook: o, found, kept, changed, onOpen, onKeep, onBack }: CardProps) {
  const late = day.meals.filter((_, i) => o.states[i] === "late").map((m) => SLOT_NAME[m.slot]), left = o.states.includes("coming");
  const offer = found.length > 0 && !kept;
  const counting = late.length > 0 && <p>{names(late)} {late.length > 1 ? "are" : "is"} not logged yet, so we count {late.length > 1 ? "them" : "it"} as eaten. If you skipped {late.length > 1 ? "them" : "it"}, tap “I skipped it”.</p>;
  if (offer) return (
    <div className="tip suggest">
      <strong>{o.far ? `Today will end ${ending(o.off, k.target.kcal)}` : `Today will end about ${say(o.short)} g short on protein`}</strong>
      <p>That is if you eat the rest of your plan as it is. We can change the meals you have left to bring you closer.</p>
      {counting}
      <div><button type="button" className="btn btn-small" onClick={onOpen}>Suggest a change</button><button type="button" className="btn btn-line btn-small" onClick={onKeep}>Keep my plan</button></div>
    </div>
  );
  const end = o.far && !kept && (left
    ? o.off > 0 ? `Today will end ${ending(o.off, k.target.kcal)}. Your other meals are already as small as they should be, so eat them as planned.` : `Today will end ${ending(o.off, k.target.kcal)}. Your other meals are already big, so add a snack if you’re hungry.`
    : o.off > 0 ? `You’re ${ending(o.off, k.target.kcal)} today. One day makes little difference, so just go back to your plan tomorrow.` : `You’re ${ending(o.off, k.target.kcal)} today. If you’re hungry, have something more and log it.`);
  if (!end && !changed && !counting) return null;
  return (
    <div className="tip suggest">
      {changed && <p><strong>Your plan is changed for today</strong>The meals you have left are set to fit what you ate. Your week plan stays the same.</p>}
      {end && <p>{end}</p>}
      {counting}
      {changed && left && <div><button type="button" className="btn btn-line btn-small" onClick={onBack}>Go back to my plan</button></div>}
    </div>
  );
}

type SheetProps = { kitchen: Kitchen; day: Day; outlook: Outlook; found: Suggestion[]; onUse: (meals: Meal[]) => void; onKeep: () => void; onClose: () => void };
export function SuggestSheet({ kitchen: k, day, outlook: o, found, onUse, onKeep, onClose }: SheetProps) {
  const [at, setAt] = useState(0);
  const s = found[at], off = s.end.kcal - k.target.kcal, protein = Math.round(s.end.protein - o.end.protein);
  const same = day.meals.filter((m, i) => o.states[i] === "coming" && !s.meals.some((x) => x.slot === m.slot)).map((m) => SLOT_NAME[m.slot]);
  return (
    <Sheet title="Suggested change" onClose={onClose}>
      {(close) => (
        <div className="suggestion">
          <p className="outcome" aria-live="polite">Today will end <strong>{ending(off, k.target.kcal)}</strong>{o.far && <> instead of {ending(o.off, k.target.kcal)}</>}{Math.abs(protein) >= 5 && <>, with {say(Math.abs(protein))} g {protein > 0 ? "more" : "less"} protein</>}.</p>
          <ul>
            {s.meals.map((m) => {
              const was = day.meals.find((x) => x.slot === m.slot)!, other = mealName(was) !== mealName(m);
              return (
                <li key={m.slot}><DishArt art={mealArt(m)} size={62} /><span><small>{SLOT_NAME[m.slot]}</small><strong>{mealName(m)}</strong><small className="now">{mealPortions(m)}</small><MacroLine m={mealMacros(k, m)} />
                  <small>Before: {other && `${mealName(was)}, `}{mealPortions(was)}, {say(mealMacros(k, was).kcal)} kcal</small></span></li>
              );
            })}
          </ul>
          {same.length > 0 && <p className="help">{names(same)} {same.length > 1 ? "stay" : "stays"} the same.</p>}
          {off > k.target.kcal * 0.05 && <p className="help">We never suggest skipping a meal or eating too little. A bit over for one day is fine.</p>}
          <p className="help">This changes today only.</p>
          {found.length > 1 && <button type="button" className="btn btn-line btn-wide" onClick={() => setAt((at + 1) % found.length)}>Show another way</button>}
          <button type="button" className="btn btn-line btn-wide" onClick={() => { onKeep(); close(); }}>Keep my plan</button>
          <footer><button type="button" className="btn btn-wide" onClick={() => { onUse(s.meals); close(); }}>Use this change</button></footer>
        </div>
      )}
    </Sheet>
  );
}

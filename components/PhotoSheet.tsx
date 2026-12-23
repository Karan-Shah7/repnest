"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/account";
import { type FoodLog, type Portion, SLOT_NAME, artOf, macrosOf, portionText } from "@/lib/food-log";
import { type Guess, type PhotoAnswer, type Reading, PHOTOS_A_DAY, SAMPLE, clashes, toGuess, weigh, weightOf } from "@/lib/photo";
import type { Kitchen, Slot } from "@/lib/plan";
import { NONE, add } from "@/lib/recipes";
import { useDemo } from "./Demo";
import { DishArt } from "./DishArt";
import { freshAt } from "./Estimate";
import { FindFood, MealSelect, PortionForm } from "./FoodSheet";
import { Icon } from "./Icon";
import { MacroLine } from "./Macros";
import { useSession } from "./Session";
import { Sheet } from "./Sheet";

type Item = Guess & { key: number };
type Step = { at: "pick" } | { at: "reading" } | { at: "check" } | { at: "weigh" } | { at: "edit"; key: number } | { at: "find"; key: number | null } | { at: "new"; key: number | null; portion: Portion; renamed?: true };

/** Makes the photo small and leaves out what a phone hides in it, such as the place it was taken. */
async function shrink(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 800 / Math.max(picture.width, picture.height)), canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale)); canvas.height = Math.max(1, Math.round(picture.height * scale));
  const paint = canvas.getContext("2d")!;
  paint.fillStyle = "#fff"; paint.fillRect(0, 0, canvas.width, canvas.height);
  paint.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.85));
}

/** For someone with a kitchen scale: one number for the whole meal makes the calories closer. */
function WeighForm({ foods, onSave, onBack }: { foods: Portion[]; onSave: (list: Portion[]) => void; onBack: () => void }) {
  const guess = Math.round(foods.reduce((sum, p) => sum + weightOf(p), 0)), unknown = foods.filter((p) => !p.g).map((p) => p.name);
  const [text, setText] = useState(""), [wrong, setWrong] = useState(false);
  const typed = /^\d+([.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : NaN, list = weigh(foods, typed);
  return (
    <form className="food-form" noValidate onSubmit={(e) => { e.preventDefault(); if (list) onSave(list); else setWrong(true); }}>
      <button type="button" className="text-link back" onClick={onBack}><Icon name="back" size={20} />Back to the list</button>
      <p className="help">Put your meal on a kitchen scale and type the grams. Leave out the weight of the plate and bowls. The calories change to fit the real weight.</p>
      {unknown.length > 0 && <p className="tip">Weigh the meal without {unknown.join(" and ")}. We do not know how much a portion of it weighs, so it stays as it is.</p>}
      <label className="field">Weight of the food, in grams<input inputMode="decimal" autoComplete="off" maxLength={7} value={text} aria-invalid={wrong} aria-describedby={wrong ? "weigh-wrong" : "weigh-guess"} onChange={(e) => { setText(e.target.value); setWrong(false); }} /><small id="weigh-guess">The list adds up to about {guess} g now.</small></label>
      {wrong && <p id="weigh-wrong" className="error" role="alert">{Number.isNaN(typed) ? "Enter the weight as a number, such as 350." : `This is too far from the ${guess} g in the list. Check the number, or check the foods first.`}</p>}
      <footer><div className="tip" aria-live="polite">{list ? <MacroLine m={list.reduce((sum, p) => add(sum, macrosOf(p)), NONE)} /> : "Enter the weight to see the calories."}</div><button className="btn btn-wide">Use this weight</button></footer>
    </form>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function PhotoSheet({ kitchen: k, log, slots, slot, onAdd, onClose }: { kitchen: Kitchen; log: FoodLog; slots: Slot[]; slot: Slot; onAdd: (p: Portion[], s: Slot) => void; onClose: () => void }) {
  const demo = useDemo(), { status } = useSession();
  const [step, setStep] = useState<Step>({ at: "pick" });
  const [items, setItems] = useState<Item[]>([]);
  const [meal, setMeal] = useState(slot);
  // The list that was weighed. Any change to it afterwards makes a new list, and the note about the weight goes away.
  const [weighed, setWeighed] = useState<{ list: Item[]; grams: number } | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [problem, setProblem] = useState("");
  const [photo, setPhoto] = useState("");
  const work = useRef<AbortController | null>(null), next = useRef(0), first = useRef(true);
  const camera = useRef<HTMLInputElement>(null), album = useRef<HTMLInputElement>(null);

  useEffect(() => () => work.current?.abort(), []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
  useEffect(() => {
    if (demo || status !== "in") return;
    let on = true;
    void supabase().then((db) => db.rpc("photos_left")).then(({ data }) => { if (on && Number.isInteger(data)) setLeft(data as number); }, () => {});
    return () => { on = false; };
  }, [demo, status]);
  // Each step starts at its title, for keyboards and screen readers.
  useEffect(() => { if (first.current) { first.current = false; return; } const title = document.getElementById("sheet-title"); title?.focus({ preventScroll: true }); title?.closest("dialog")?.scrollTo(0, 0); }, [step]);

  const show = (r: Reading) => { setItems(r.foods.map((f) => ({ ...toGuess(f), key: next.current++ }))); setStep({ at: "check" }); };
  const stop = (text: string) => { setProblem(text); setStep({ at: "pick" }); };

  async function read(file: File | undefined) {
    if (!file) return;
    const job = (work.current = new AbortController());
    setProblem("");
    let small: Blob;
    try { small = await shrink(file); } catch { return stop("This file could not be opened as a photo. Try another one, or take a new photo."); }
    if (job.signal.aborted) return;
    setPhoto(URL.createObjectURL(small));
    setStep({ at: "reading" });
    let answer: PhotoAnswer;
    try {
      const { data } = await (await supabase()).auth.getSession();
      const r = await fetch("/api/meal-photo", { method: "POST", headers: { authorization: `Bearer ${data.session?.access_token ?? ""}`, "content-type": "image/jpeg" }, body: small, signal: job.signal });
      answer = await r.json();
    } catch { if (!job.signal.aborted) stop("We could not reach the server. Check your internet connection and try again."); return; }
    if (job.signal.aborted) return;
    if (Number.isInteger(answer.left)) setLeft(answer.left!);
    if (answer.ok) return answer.reading.isFood ? show(answer.reading) : stop("We could not see any food in this photo. Try again from above, in good light, with the whole plate in view.");
    stop({
      login: "Your login has ended. Log in again to use meal photos.",
      limit: `You have used your ${PHOTOS_A_DAY} photos for today. You can use more after ${freshAt()}.`,
      busy: `The free AI service has reached its limit for today. Photos work again after ${freshAt()}.`,
      photo: "This photo could not be used. Try another one.",
      off: "Meal photos are not switched on for this site.",
      failed: "The AI service did not answer properly, so this photo was not read. Try again in a minute.",
    }[answer.why]);
  }

  const put = (key: number | null, p: Portion) => {
    const fresh = { portion: p, sure: true, ours: false };
    setItems((list) => (key === null ? [...list, { ...fresh, key: next.current++ }] : list.map((i) => (i.key === key ? { ...fresh, ours: i.ours && i.portion.ref === p.ref, key } : i))));
    setStep({ at: "check" });
  };
  const editing = step.at === "edit" ? items.find((i) => i.key === step.key) : undefined;
  const title = { pick: "Add from a photo", reading: "Reading your photo", check: "Check the foods", weigh: "Weigh your meal", edit: "Change this food", find: step.at === "find" && step.key !== null ? "Choose the right food" : "Add a food", new: "Add a food" }[step.at];

  return (
    <Sheet title={title} onClose={onClose}>
      {(close) => {
        const byHand = <button type="button" className="btn btn-line btn-wide" onClick={() => setStep({ at: "find", key: null })}>Add food by hand</button>;
        if (step.at === "pick") return (
          <div className="photo">
            {problem && <p className="tip photo-problem" role="alert">{problem}</p>}
            {demo ? <>
              <p>Take a photo of your meal and an AI lists the foods in it, with calories. You check everything before it is added.</p>
              <p className="help">This is the demo, so it shows a sample answer. No photo is taken or sent.</p>
              <button type="button" className="btn btn-wide" onClick={() => show(SAMPLE)}><Icon name="camera" />See a sample answer</button>
            </> : status === "in" ? <>
              <p>Take it from above, in good light, with the whole plate in view.</p>
              <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
              <input ref={album} type="file" accept="image/*" hidden onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
              <div className="photo-ways">
                <button type="button" className="btn btn-wide touch-only" disabled={left === 0} onClick={() => camera.current?.click()}><Icon name="camera" />Take a photo</button>
                <button type="button" className="btn btn-wide" disabled={left === 0} onClick={() => album.current?.click()}>Choose a photo</button>
              </div>
              {left !== null && !(left === 0 && problem) && <p className="photo-left">{left ? `${plural(left, "photo")} left today` : `You have used your ${PHOTOS_A_DAY} photos for today. You can use more after ${freshAt()}.`}</p>}
              <div className="tip"><strong>Where your photo goes</strong>It is sent to Cloudflare, the AI service that reads it. RepNest does not keep it. Cloudflare says it does not keep photos after answering or use them to train AI. <Link href="/privacy">How we handle your data</Link></div>
              <p className="small">Photos use a free AI service with a daily limit, so everyone gets {PHOTOS_A_DAY} a day. Adding food by hand has no limit.</p>
            </> : status === "loading" ? <p aria-busy="true">One moment.</p> : status === "off" ? <p>Meal photos are not switched on for this site.</p> : <>
              <p>Meal photos need a free account, because the free AI service we use has a daily limit for each person.</p>
              <Link className="btn btn-wide" href="/login">Log in or sign up</Link>
            </>}
            {byHand}
          </div>
        );
        if (step.at === "reading") return (
          <div className="photo photo-reading" role="status">{photo && <img src={photo} alt="Your meal" />}<p>Looking for the foods on your plate. This usually takes 5 to 20 seconds.</p><i className="photo-bar"><i /></i></div>
        );
        if (step.at === "find") return <FindFood kitchen={k} log={log} slots={[]} slot={meal} onPick={(p) => setStep({ at: "new", key: step.key, portion: p })} onType={(p) => put(step.key, p)}
          onBack={() => setStep(items.length ? { at: "check" } : { at: "pick" })} />;
        if (step.at === "new") return <PortionForm start={step.portion} slots={[]} slot={meal} action={() => "Use this food"} onSave={(p) => put(step.key, p)} onBack={() => setStep(step.renamed ? { at: "edit", key: step.key! } : { at: "find", key: step.key })} back={step.renamed ? "Back" : undefined} />;
        if (step.at === "weigh") return <WeighForm foods={items.map((i) => i.portion)} onBack={() => setStep({ at: "check" })} onSave={(list) => { const now = items.map((i, at) => ({ ...i, portion: list[at] })); setItems(now); setWeighed({ list: now, grams: Math.round(list.reduce((sum, p) => sum + weightOf(p), 0)) }); setStep({ at: "check" }); }} />;
        if (editing) return <PortionForm rename={{ kitchen: k, onPick: (p) => setStep({ at: "new", key: editing.key, portion: p, renamed: true }) }} key={editing.key} start={editing.portion} slots={[]} slot={meal} action={() => "Save"} onSave={(p) => put(editing.key, p)} onBack={() => setStep({ at: "check" })} back="Back to the list"
          onSwap={() => setStep({ at: "find", key: editing.key })} onDelete={() => { setItems((l) => l.filter((i) => i.key !== editing.key)); setStep({ at: "check" }); }} />;
        const total = items.reduce((sum, i) => add(sum, macrosOf(i.portion)), NONE);
        return (
          <div className="photo photo-check">
            <div className="photo-top">{photo && <img src={photo} alt="Your meal" />}<p>These are estimates, and photos can be read wrongly. They cannot show hidden oil, ghee or fillings. Tap a food to change it.</p></div>
            {items.length ? <ul>{items.map((i) => {
              const off = clashes(i.portion.name, k.profile.diet), { name } = i.portion;
              return (
                <li key={i.key}>
                  <button type="button" className="food-pick" onClick={() => setStep({ at: "edit", key: i.key })}><DishArt art={artOf(i.portion.ref)} size={48} /><span><strong>{name}</strong><small>{portionText(i.portion)}</small><MacroLine m={macrosOf(i.portion)} />{i.portion.guess && <small>AI estimate</small>}{off ? <small className="check">Not in your food choices. Check the name.</small> : !i.sure && <small className="check">Not sure about this one. Check it.</small>}</span><Icon name="edit" size={20} /></button>
                  <button type="button" className="round" aria-label={`Remove ${name}`} onClick={() => setItems((l) => l.filter((x) => x.key !== i.key))}><Icon name="close" size={20} /></button>
                </li>
              );
            })}</ul> : <p className="help">Nothing in the list.</p>}
            <button type="button" className="btn btn-line btn-wide" onClick={() => setStep({ at: "find", key: null })}><Icon name="plus" size={20} />Add something that is missing</button>
            <p className="small">Fillings inside a dish, like paneer in a taco, are already counted with it.</p>
            {items.some((i) => i.portion.g) && <div className="tip photo-weigh"><strong>{weighed?.list === items ? `Changed to fit ${weighed.grams} g` : "Have a kitchen scale?"}</strong>{weighed?.list === items ? "The calories now use the weight you typed." : "Weighing your meal makes the calories closer to the truth."}<button type="button" className="btn btn-line btn-wide" onClick={() => setStep({ at: "weigh" })}>{weighed?.list === items ? "Change the weight" : "I weighed it"}</button></div>}
            <MealSelect slots={slots} value={meal} onChange={setMeal} />
            {items.length > 0 && <footer><div className="tip" aria-live="polite"><MacroLine m={total} /></div><button type="button" className="btn btn-wide" onClick={() => { onAdd(items.map((i) => i.portion), meal); close(); }}>Add {plural(items.length, "food")} to {SLOT_NAME[meal].toLowerCase()}</button></footer>}
          </div>
        );
      }}
    </Sheet>
  );
}

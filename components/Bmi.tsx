"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORIES, type Category, type Ranges, STARTS, bmi, categoryOf, disagreement, weightBands } from "@/lib/bmi";
import { type Answers, EMPTY, LB, heightCm, loadAnswers, problem, weightKg } from "@/lib/profile";
import { Logo } from "./Logo";
import { Fields } from "./Setup";
import { StartLink } from "./StartLink";

const NAMES: Record<Category, string> = { under: "Underweight", healthy: "Healthy", over: "Overweight", obese: "Obese" };
const KEY = "repnest.bmi-ranges";
const LOW = 15, HIGH = 35;
const place = (n: number) => ((Math.min(HIGH, Math.max(LOW, n)) - LOW) / (HIGH - LOW)) * 100;

function useRanges() {
  const [ranges, setRanges] = useState<Ranges>("who");
  useEffect(() => { try { if (localStorage.getItem(KEY) === "indian") setRanges("indian"); } catch { /* keep the default */ } }, []);
  return [ranges, (next: Ranges) => { setRanges(next); try { localStorage.setItem(KEY, next); } catch { /* only lasts for this visit */ } }] as const;
}

function RangePicker({ value, onPick }: { value: Ranges; onPick: (r: Ranges) => void }) {
  return (
    <fieldset className="units range-picker">
      <legend className="sr-only">BMI ranges</legend>
      {([["who", "WHO ranges"], ["indian", "Indian ranges"]] as const).map(([id, title]) => (
        <label key={id}><input type="radio" name="bmi-ranges" checked={value === id} onChange={() => onPick(id)} /><span>{title}</span></label>
      ))}
    </fieldset>
  );
}

function Result({ kg, cm, unit, ranges }: { kg: number; cm: number; unit: "kg" | "lb"; ranges: Ranges }) {
  const value = bmi(kg, cm);
  const category = categoryOf(value, ranges);
  const [from, to] = weightBands(cm, ranges, unit === "lb" ? LB : 1).healthy;
  const differ = disagreement(value);
  const edges = [LOW, ...STARTS[ranges], HIGH];
  return (
    <>
      <p className="bmi-value"><b className="wide">{value.toFixed(1)}</b><span><i className={`dot ${category}`} />{NAMES[category]}</span></p>
      <div className="bmi-scale" aria-hidden="true">
        <div>{CATEGORIES.map((c, i) => <i key={c} className={c} style={{ width: `${place(edges[i + 1]) - place(edges[i])}%` }} />)}</div>
        <b style={{ left: `${place(value)}%` }} />
        {STARTS[ranges].map((n) => <span key={n} style={{ left: `${place(n)}%` }}>{n}</span>)}
      </div>
      <p>Healthy weight for your height: <strong>{`${from} to ${to} ${unit}`.replaceAll(" ", "\u00a0")}</strong></p>
      {differ && <p className="bmi-differ">{differ}</p>}
    </>
  );
}

/** Small version for the daily target page. */
export function BmiCard({ kg, cm, unit }: { kg: number; cm: number; unit: "kg" | "lb" }) {
  const [ranges, setRanges] = useRanges();
  return (
    <section className="bmi-card">
      <h2>Your BMI</h2>
      <Result kg={kg} cm={cm} unit={unit} ranges={ranges} />
      <RangePicker value={ranges} onPick={setRanges} />
      <p className="small">BMI cannot tell muscle from fat, so it can read high if you lift weights. It does not set your calorie goal.</p>
      <Link className="btn btn-line btn-small bmi-more" href="/bmi">See the BMI chart</Link>
    </section>
  );
}

const CM_ROWS = Array.from({ length: 11 }, (_, i) => 145 + i * 5);
const INCH_ROWS = Array.from({ length: 11 }, (_, i) => 57 + i * 2);

export function BmiPage() {
  const [a, setA] = useState<Answers>(EMPTY);
  const [ranges, setRanges] = useRanges();
  useEffect(() => setA(loadAnswers()), []);
  // Changes here are for trying things out. They do not touch the saved profile.
  const set = (change: Partial<Answers>) => setA((old) => ({ ...old, ...change }));

  const noHeight = problem("height", a), noWeight = problem("weight", a);
  const cm = noHeight ? null : heightCm(a), kg = noWeight ? null : weightKg(a);
  const typedHeight = !!(a.heightUnit === "cm" ? a.cm : a.feet), typedWeight = !!a.weight;
  const feet = a.heightUnit === "ft", unitKg = a.weightUnit === "lb" ? LB : 1;
  const rows = feet ? INCH_ROWS.map((n) => ({ cm: n * 2.54, label: `${Math.floor(n / 12)} ft ${n % 12}` })) : CM_ROWS.map((n) => ({ cm: n, label: `${n} cm` }));
  const step = rows[1].cm - rows[0].cm;
  const mine = cm === null ? -1 : rows.findIndex((r) => Math.abs(r.cm - cm) <= step / 2 + 1e-6);
  const category = cm && kg ? categoryOf(bmi(kg, cm), ranges) : null;

  return (
    <main className="target bmi-page">
      <header><Link href="/" aria-label="RepNest home"><Logo size={30} /></Link></header>
      <h1 className="wide">BMI calculator</h1>
      <p className="help">For adults aged 18 and over. It does not apply during pregnancy.</p>

      <div className="target-grid">
        <section className="bmi-inputs">
          <div><h2>Your height</h2><Fields step="height" a={a} set={set} bad={typedHeight && !!noHeight} /></div>
          <div><h2>Your weight</h2><Fields step="weight" a={a} set={set} bad={typedWeight && !!noWeight} /></div>
        </section>
        <section className="bmi-card" aria-live="polite">
          <h2>Your BMI</h2>
          {cm && kg
            ? <Result kg={kg} cm={cm} unit={a.weightUnit} ranges={ranges} />
            : <p id="step-error" className="help">{(typedHeight && noHeight) || (typedWeight && noWeight) || "Enter your height and weight to see your result."}</p>}
          <RangePicker value={ranges} onPick={setRanges} />
          <p className="small">{ranges === "indian"
            ? "These ranges start lower because health risks tend to begin at a lower BMI for people of South Asian background."
            : "These are the World Health Organization ranges used in most countries."}</p>
        </section>
      </div>

      <section className="bmi-chart">
        <h2>Healthy weight by height</h2>
        <p className="help">Weights are in {a.weightUnit === "lb" ? "pounds" : "kilograms"}, using the {ranges === "indian" ? "Indian" : "WHO"} ranges.{mine >= 0 && " The row closest to your height is outlined."}</p>
        <table>
          <thead><tr><th scope="col">Height</th>{CATEGORIES.map((c) => <th scope="col" key={c}><i className={`dot ${c}`} />{NAMES[c]}</th>)}</tr></thead>
          <tbody>
            {rows.map((row, i) => {
              const bands = weightBands(row.cm, ranges, unitKg);
              return (
                <tr key={row.label} className={i === mine ? "is-mine" : ""}>
                  <th scope="row">{row.label}</th>
                  {CATEGORIES.map((c) => {
                    const [first, last] = bands[c];
                    return <td key={c} className={c === "healthy" ? "is-healthy" : ""}>{first === null ? `Up to ${last}` : last === null ? `${first}+` : `${first}–${last}`}</td>;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="bmi-notes">
        <h2>What BMI can and cannot tell you</h2>
        <p>BMI is your weight in kilograms divided by your height in metres squared. It is a quick check, not a diagnosis.</p>
        <p><strong>It cannot tell muscle from fat.</strong> If you lift weights, you can be fit and still land in the overweight range. {category === "over" || category === "obese" ? "Your waist size, strength and how you feel matter too. " : ""}If you are worried about your weight, talk to a doctor.</p>
        <p>Where the ranges come from: <a href="https://apps.who.int/nutrition/landscape/help.aspx?menu=0&helpid=420">World Health Organization</a> and the <a href="https://pubmed.ncbi.nlm.nih.gov/19582986/">2009 expert statement for Asian Indians</a>, which uses 23 for overweight and 25 for obese. We use the WHO limit of 18.5 for underweight in both. More about BMI and muscle from the <a href="https://www.cdc.gov/bmi/faq/index.html">CDC</a>.</p>
        <StartLink className="btn" text="Get my calorie target" done="See my calorie target" to="/target" />
      </section>
    </main>
  );
}

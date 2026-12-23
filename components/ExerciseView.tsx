"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MUSCLE_NAME, TOOL_NAME, getExercise, toolOf } from "@/lib/exercises";
import type { HowTo } from "@/lib/howto";
import { waysToDo } from "@/lib/workout";
import { Guide } from "./Guide";
import { Icon } from "./Icon";

export function ExerciseView({ id, howto }: { id: string; howto?: HowTo }) {
  const e = getExercise(id)!, ways = waysToDo(id), plan = useSearchParams().get("from") === "plan";
  return (
    <main className="app exercise">
      <Link className="text-link back" href={plan ? "/workout" : "/workout/exercises"}><Icon name="back" size={20} />{plan ? "Workout" : "Exercise library"}</Link>
      <h1 className="wide">{e.name}</h1>
      <p className="help">{MUSCLE_NAME[e.main]}, {TOOL_NAME[toolOf(e)].toLowerCase()}</p>
      <Guide e={e} howto={howto}>
        {ways.list.length > 0 && <>
          <h2>{ways.exact ? "Other ways to do it" : "More for the same muscle"}</h2>
          <ul className="move-list">{ways.list.map((w) => <li key={w.id}><Link href={`/workout/exercises/${w.id}${plan ? "?from=plan" : ""}`}><span><strong>{w.name}</strong><small>{TOOL_NAME[toolOf(w)]}</small></span><Icon name="back" size={20} /></Link></li>)}</ul>
        </>}
      </Guide>
    </main>
  );
}

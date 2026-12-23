"use client";

import { useRef, useState } from "react";
import { type Backup, makeBackup, readBackup } from "@/lib/backup";
import { loadMine, saveMine } from "@/lib/my-recipes";
import { kitchen } from "@/lib/plan";
import { type SavedPlan, loadPlan, savePlan } from "@/lib/plan-store";
import { joinFood, loadFood, saveFood } from "@/lib/food-log";
import { joinLogs, loadLog, saveLog } from "@/lib/log";
import { loadWorkout, saveWorkout } from "@/lib/workout";
import { loadAnswers, saveAnswers, toProfile } from "@/lib/profile";

export function BackupCard() {
  const pick = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<Backup | null>(null);
  const [message, setMessage] = useState("");

  const download = () => {
    const recipes = loadMine(), answers = loadAnswers(), profile = toProfile(answers);
    const text = JSON.stringify(makeBackup(answers, profile && loadPlan(kitchen(profile)), recipes, loadWorkout(), loadLog(), loadFood()), null, 2);
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `repnest-backup-${new Date().toLocaleDateString("en-CA")}.json` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    setMessage("Your backup is in your downloads.");
  };
  const read = async (file?: File) => {
    if (!file) return;
    const backup = file.size < 5_000_000 ? readBackup(await file.text().catch(() => "")) : null;
    setFound(backup);
    setMessage(backup ? "" : "This is not a RepNest backup file, or it is damaged.");
  };
  const restore = () => {
    if (!found) return;
    const ok = saveMine(found.recipes) && saveAnswers(found.answers) && (!found.plan || savePlan(found.plan as SavedPlan)) && (!found.workout || saveWorkout(found.workout)) && saveLog(joinLogs(loadLog(), found.log)) && saveFood(joinFood(loadFood(), found.food));
    if (ok) location.reload(); else setMessage("This browser would not save everything. Check that storage is not blocked or full, then try again.");
  };

  return (
    <section className="backup">
      <h2>Backup</h2>
      <p>One file with your answers, diet plan, workout plan, workout logs, food log and own recipes. Keep it private, because it has your body details.</p>
      <div className="own-actions"><button type="button" className="btn btn-line" onClick={download}>Download backup</button><button type="button" className="btn btn-line" onClick={() => pick.current?.click()}>Restore a backup</button></div>
      <input ref={pick} type="file" accept=".json,application/json" hidden onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
      {found && (
        <div className="tip" role="alert">
          <p>This backup{found.saved && ` from ${new Date(found.saved).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`} has {found.recipes.length} own {found.recipes.length === 1 ? "recipe" : "recipes"}. Restoring it replaces the answers, plans and own recipes you have now. Workout and food logs in it are added to yours.</p>
          <div className="own-actions"><button type="button" className="btn btn-line" onClick={() => setFound(null)}>Cancel</button><button type="button" className="btn" onClick={restore}>Replace and restore</button></div>
        </div>
      )}
      <p role="status">{message}</p>
    </section>
  );
}

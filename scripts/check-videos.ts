// Asks YouTube about every video in the exercise library and lists any that are gone or no longer play on other sites.
// Run it now and then: npm run check-videos
import { getExercise } from "../lib/exercises.ts";
import { HOWTO } from "../lib/howto.ts";

const jobs = Object.entries(HOWTO).flatMap(([id, h]) => (h.video ? [{ name: getExercise(id)?.name ?? id, video: h.video }] : []));
const total = jobs.length, broken: string[] = [], unsure: string[] = [];

async function worker() {
  for (let job; (job = jobs.shift()); ) {
    const line = `${job.name}: https://www.youtube.com/watch?v=${job.video.id} (${job.video.by})`;
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${job.video.id}`, { signal: AbortSignal.timeout(15000) });
      // 401 and 403 mean the owner stopped it playing on other sites, 400 and 404 that it is gone or private.
      if ([400, 401, 403, 404].includes(r.status)) broken.push(line);
      else if (!r.ok) unsure.push(`${line}, YouTube answered ${r.status}`);
    } catch { unsure.push(`${line}, no answer`); }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));

console.log(`${total - broken.length - unsure.length} of ${total} videos are fine.`);
if (broken.length) console.log(`\nReplace these:\n${broken.join("\n")}`);
if (unsure.length) console.log(`\nCould not check these, so try again later:\n${unsure.join("\n")}`);
process.exitCode = broken.length || unsure.length ? 1 : 0;

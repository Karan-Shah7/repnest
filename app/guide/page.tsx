import type { ReactNode } from "react";
import { AppNav } from "@/components/AppNav";
import { InstallCard } from "@/components/InstallCard";
import { SeenGuide } from "@/components/GuideLink";
import { StartLink } from "@/components/StartLink";

export const metadata = { title: "How to use RepNest", description: "Short steps with pictures: set up your plan, log food and workouts, watch exercise videos, see your progress and add RepNest to your phone." };

type Part = { id: string; short: string; title: string; steps: ReactNode[]; tip?: ReactNode; pictures: [file: string, alt: string][] };

const PARTS: Part[] = [
  {
    id: "start", short: "Set up", title: "Set up your plan",
    steps: [
      <>Tap <b>Get started</b> and log in with Google, or make an account with your email.</>,
      <>Answer 8 short questions about your body, your goal and your food.</>,
      <>You get your daily calories and a 7-day diet plan.</>,
    ],
    tip: <>Did your weight or goal change? Open <b>My target</b> and tap the pencil next to that answer.</>,
    pictures: [["setup", "The question about your main goal, with four goals to choose from"]],
  },
  {
    id: "diet", short: "Diet plan", title: "Follow your diet plan",
    steps: [
      <>Open <b>Diet plan</b> and tap a day at the top to see its meals.</>,
      <>Tap <b>See recipe</b> for the ingredients and steps.</>,
      <>Do not like a meal? Tap the two arrows next to it, choose another and tap <b>Use this meal</b>.</>,
      <>Tap <b>I ate this</b> after you eat. It goes into your food log.</>,
    ],
    tip: <>You can add your own dishes too. Open <b>Recipes</b> and tap <b>Add a recipe</b>.</>,
    pictures: [["plan", "Meals of one day, each with calories, See recipe and I ate this"], ["swap", "Choosing another lunch from a list of meals"]],
  },
  {
    id: "food", short: "Log food", title: "Log what you really ate",
    steps: [
      <>Open <b>Diet plan</b>, then <b>Food log</b>. It shows the calories you have left today.</>,
      <>Tap <b>Add</b> next to a meal, such as Lunch.</>,
      <>Search for the food, or tap <b>Type numbers</b> to copy them from a packet.</>,
      <>Set how much you had and add it.</>,
      <>To use a photo, tap <b>Add from a photo</b>. An AI lists the foods, and you check them before they are added.</>,
    ],
    tip: <>Added something by mistake? Tap that food, then <b>Delete from food log</b>. Photo results are estimates, and you get 5 photos a day. If you have a kitchen scale, tap <b>I weighed it</b> after the photo for closer calories.</>,
    pictures: [["food", "The food log with calories left and the Add from a photo button"], ["add", "Searching for a food to add to lunch"], ["photo", "Foods found in a photo, ready to check"]],
  },
  {
    id: "workout", short: "Workout", title: "Do and log a workout",
    steps: [
      <>Open <b>Workout</b>. The first time, tell us where you train and on which days.</>,
      <>On a workout day, tap <b>Start workout</b>.</>,
      <>For each set, check the weight in kg or lb and tap how many reps you did. The set is saved and the rest timer starts.</>,
      <>When you are done, tap <b>Finish workout</b>.</>,
    ],
    tip: <>Missed a day? The Workout page asks if you want to move it to another day that week.</>,
    pictures: [["workout", "Today’s workout with the Start workout button"], ["sets", "Logging the weight and reps of each set, with the rest timer"]],
  },
  {
    id: "videos", short: "Exercise videos", title: "Learn how to do an exercise",
    steps: [
      <>Tap <b>How to do it</b> under any exercise in your workout.</>,
      <>See which muscles it works, watch the video and read the steps.</>,
      <>To look up any exercise, open <b>Workout</b>, then <b>Exercise library</b>.</>,
    ],
    pictures: [["exercise", "The bench press page with the muscles it works in red"]],
  },
  {
    id: "progress", short: "Progress", title: "See your progress",
    steps: [
      <>Open <b>Workout</b>, then <b>Your progress</b>.</>,
      <>The calendar shows the workouts you did, did not finish or missed. Tap a day to see it.</>,
      <>Choose an exercise to see how your weights went up.</>,
    ],
    pictures: [["progress", "A calendar with finished workouts marked"], ["chart", "A chart of the heaviest set going up over two months"]],
  },
];

export default function Page() {
  return (
    <>
      <AppNav />
      <SeenGuide />
      <main className="app how-guide">
        <h1 className="wide">How to use RepNest</h1>
        <p className="help">Short steps with pictures. Tap what you want to learn.</p>
        <nav className="guide-parts" aria-label="Parts of this guide">
          {PARTS.map((p) => <a key={p.id} href={`#${p.id}`}>{p.short}</a>)}
          <a href="#install">Add to your phone</a>
        </nav>
        {PARTS.map((p) => (
          <section key={p.id} id={p.id} aria-labelledby={`${p.id}-title`}>
            <div>
              <h2 id={`${p.id}-title`} className="wide">{p.title}</h2>
              <ol className="steps">{p.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              {p.tip && <p className="tip">{p.tip}</p>}
            </div>
            <div className="guide-shots" {...(p.pictures.length > 1 && { tabIndex: 0, role: "group", "aria-label": `Pictures: ${p.title}` })}>
              {p.pictures.map(([file, alt]) => <img key={file} src={`/guide/${file}.webp`} width={585} height={1140} alt={alt} loading="lazy" />)}
            </div>
          </section>
        ))}
        <InstallCard place="account" />
        <p className="tip">Tap the <b>RepNest</b> logo at the top of any page to see the home page. <b>Go to my plan</b> brings you back.</p>
        <p className="small">The people and numbers in the pictures are made up.</p>
        <div className="guide-end"><StartLink className="btn btn-wide" text="Get started" /></div>
      </main>
    </>
  );
}

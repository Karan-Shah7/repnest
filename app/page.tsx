import Link from "next/link";
import { EndDemo } from "@/components/Demo";
import { LoginLink } from "@/components/Session";
import { GuideLink } from "@/components/GuideLink";
import { Icon, type IconName } from "@/components/Icon";
import { InstallCard } from "@/components/InstallCard";
import { Logo } from "@/components/Logo";
import { PhoneTilt } from "@/components/PhoneTilt";
import { PlateHero } from "@/components/PlateHero";
import { StartLink } from "@/components/StartLink";
import { TodayPhone } from "@/components/TodayPhone";

const GOALS = [
  { label: "Lose fat", kcal: 2000 },
  { label: "Lose fat and build muscle", kcal: 2250 },
  { label: "Stay the same", kcal: 2500 },
  { label: "Build muscle", kcal: 2750 },
];

const FOODS = [
  ["rajma", "Rajma chawal"],
  ["palak", "Palak tofu with roti"],
  ["eggs", "Masala eggs"],
  ["chicken", "Chicken curry"],
  ["bean", "Mexican bean bowl"],
];

const ALSO: { icon: IconName; title: string; text: string }[] = [
  { icon: "video", title: "Exercise videos", text: "Clear steps, common mistakes and a real coach showing the movement." },
  { icon: "camera", title: "Meal photos", text: "Take a photo of your food and get an estimate of its calories. Up to 5 a day, with a free account." },
];

export default function Home() {
  return (
    <>
      <header className="site-head wrap">
        <Link href="/" aria-label="RepNest home"><Logo size={34} /></Link>
        <nav aria-label="Main"><Link className="text-link" href="/bmi">BMI<span className="wide-only">&nbsp;calculator</span></Link><LoginLink /></nav>
      </header>

      <EndDemo />
      <main>
        <PlateHero />

        <section className="wrap split preview">
          <div>
            <h2 className="wide">See your whole day at a glance</h2>
            <p>Calories left, protein so far and what to eat next, including food before and after your workout. Mark a meal as eaten with one tap.</p>
          </div>
          <PhoneTilt><TodayPhone /></PhoneTilt>
        </section>

        <section className="wrap split">
          <div>
            <h2 className="wide">Calories that match your goal</h2>
            <p>Answer a few questions and RepNest works out your maintenance calories, then adjusts them for what you want to do.</p>
          </div>
          <div>
            <ul className="goals">
              {GOALS.map((goal, i) => (
                <li key={goal.label} className={i === 1 ? "is-on" : ""} style={{ width: `${(goal.kcal / 2750) * 100}%` }}>
                  <span>{goal.label}</span><b className="wide">{goal.kcal.toLocaleString("en-US")}</b>
                </li>
              ))}
            </ul>
            <p className="note">Example for someone who maintains at 2,500 kcal a day.</p>
          </div>
        </section>

        <section className="wrap foods">
          <div>
            <h2 className="wide">Home-style food you will want to eat again</h2>
            <p>Choose pure veg, eggetarian or non-veg. Every meal has portions, macros and a short recipe. Not in the mood? Swap it, or add a recipe of your own.</p>
          </div>
          <ul>
            {FOODS.map(([file, name]) => (
              <li key={file}><img src={`/food/${file}.svg`} width={200} height={200} alt="" loading="lazy" />{name}</li>
            ))}
          </ul>
        </section>

        <section className="wrap split more">
          <div>
            <h2 className="wide">Help along the way</h2>
            <p>Next to the diet plan, workout plan, workout log and progress charts, you also get these.</p>
            <GuideLink />
          </div>
          <ul>
            {ALSO.map((item) => (
              <li key={item.title}><Icon name={item.icon} size={36} stroke={1.8} /><div><h3>{item.title}</h3><p>{item.text}</p></div></li>
            ))}
          </ul>
        </section>

        <InstallCard place="home" />

        <section className="wrap">
          <div className="final"><h2 className="wide">Get your plan today. <br />It is free.</h2><StartLink className="btn btn-dark" text="Get started" /></div>
        </section>
      </main>

      <footer className="wrap site-foot"><Logo size={26} /><p>For adults aged 18 and over. Numbers are estimates, not medical advice.</p></footer>
    </>
  );
}

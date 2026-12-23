import { EATEN, MEALS, TARGET, eatenTotal } from "@/lib/sample-day";
import { DayRing } from "./DayRing";
import { Icon, type IconName } from "./Icon";
import { LogoMark } from "./Logo";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TABS: [IconName, string][] = [["today", "Today"], ["diet", "Diet"], ["workout", "Workout"], ["account", "Account"]];
const MACROS = [["Protein", "protein", "--yellow"], ["Carbs", "carbs", "--teal"], ["Fat", "fat", "--purple"]] as const;

/** A picture of the app for the landing page. Nothing in it can be pressed. */
export function TodayPhone() {
  const next = MEALS[EATEN];
  const left = TARGET.kcal - eatenTotal("kcal");
  return (
    <div className="phone" role="img" aria-label={`Preview of the Today screen: ${left} of ${TARGET.kcal} calories left, with the next meal ready to mark as eaten.`}>
      <div aria-hidden="true">
        <div className="phone-head"><span className="wide">Today</span><LogoMark size={36} /></div>
        <div className="week">
          {DAYS.map((day, i) => (
            <div key={day} className={i === 1 ? "is-today" : i === 0 ? "is-done" : ""}>{day}<b>{21 + i}</b></div>
          ))}
        </div>
        <div className="ring-wrap">
          <DayRing parts={MEALS.map((m) => m.kcal)} done={EATEN} />
          <div className="ring-text"><span className="wide">{left.toLocaleString("en-US")}</span><small>kcal left of {TARGET.kcal.toLocaleString("en-US")}</small></div>
        </div>
        <div className="macros">
          {MACROS.map(([label, key, color]) => (
            <div key={key}>
              <span style={{ color: `var(${color})` }}>{label}</span>
              <i><i style={{ width: `${(eatenTotal(key) / TARGET[key]) * 100}%`, background: `var(${color})` }} /></i>
              <b>{eatenTotal(key)} <small>of {TARGET[key]} g</small></b>
            </div>
          ))}
        </div>
        <div className="next-meal">
          <div>
            <img src="/food/toast.svg" width={72} height={72} alt="" loading="lazy" />
            <p><small>Next, before your workout</small><strong>{next.name}</strong><span><b>{next.kcal} kcal</b> <em className="p">{next.protein} g protein</em> <em className="c">{next.carbs} g carbs</em></span></p>
          </div>
          <div><span className="btn btn-small"><Icon name="check" size={19} stroke={2.6} />Mark as eaten</span><span className="btn btn-small btn-line"><Icon name="swap" size={18} />Swap</span></div>
        </div>
        <div className="tabs">{TABS.map(([icon, label], i) => <span key={label} className={i === 0 ? "is-on" : ""}><Icon name={icon} />{label}</span>)}</div>
      </div>
    </div>
  );
}

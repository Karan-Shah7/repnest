import type { Macros as Values } from "@/lib/recipes";

export const say = (n: number) => Math.round(n).toLocaleString("en-US");

export function MacroLine({ m }: { m: Values }) {
  return <span className="macro-line"><b>{say(m.kcal)} kcal</b> <em className="p">{say(m.protein)} g protein</em> <em className="c">{say(m.carbs)} g carbs</em> <em className="f">{say(m.fat)} g fat</em></span>;
}

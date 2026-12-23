// Finds allergens and meat in text a person typed, such as "2 tbsp butter" or "chicken curry".
const LISTS: Record<string, string> = {
  milk: "milk curd yogurt yoghurt dahi paneer cheese butter ghee cream khoya mawa whey buttermilk chaas chhaas lassi raita malai kefir feta mozzarella",
  gluten: "wheat atta maida bread roti chapati naan pav paratha pasta noodle macaroni spaghetti sooji suji rava semolina dalia oat barley seitan couscous bulgur",
  soya: "soya soy tofu edamame tempeh",
  nuts: "nut almond cashew walnut pistachio pista badam kaju akhrot hazelnut pecan",
  peanuts: "peanut groundnut moongphali",
  "onion-garlic": "onion garlic shallot leek scallion",
  egg: "egg omelette omelet mayonnaise mayo",
  meat: "chicken mutton lamb goat pork beef meat fish prawn shrimp crab squid bacon ham sausage turkey duck tuna salmon anchovy",
};
const GROUP = new Map(Object.entries(LISTS).flatMap(([group, list]) => list.split(" ").map((word) => [word, group] as const)));

/** "Tomatoes" and "tomato" should match, so plural endings are dropped. */
export const stem = (word: string) => word.replace(/ies$/, "y").replace(/(o|s|x|ch|sh)es$/, "$1").replace(/s$/, "");

export function contains(text: string): Set<string> {
  const plain = ` ${text.toLowerCase().split(/[^a-z]+/).filter(Boolean).map(stem).join(" ")} `
    .replace(/ (coconut|almond|cashew|soy|soya|oat|rice) milk(?= )/g, " $1").replace(/ (peanut|almond|cashew|cocoa) butter(?= )/g, " $1")
    .replace(/ (no|without) \w+(?= )/g, "").replace(/ \w+ free(?= )/g, "");
  return new Set(plain.split(" ").flatMap((word) => GROUP.get(word) ?? []));
}

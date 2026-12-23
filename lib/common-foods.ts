// Everyday foods for the food log, for one usual portion. No page code here.
// "per100" is [kcal, protein, carbs, fat] from the USDA record in "fdc". "uses" is worked out from typical ingredients, in grams for one unit.
import { FOODS, type FoodId } from "./foods.ts";
import { type Avoid, type Macros, NONE, add, allowed, food } from "./recipes.ts";
import type { Diet } from "./profile.ts";

type Known = { per100: [number, number, number, number]; fdc: number; g: number; has?: string[] };
type Mixed = { uses: Partial<Record<FoodId, number>>; g?: number };
export type Common = { id: string; name: string; unit: string; diet: Diet; art: string; also?: string } & (Known | Mixed);

const plain = (id: string, name: string, unit: string, art: string, from: FoodId, g: number, also = ""): Common => ({ id, name, unit, diet: "veg", art, uses: { [from]: g }, g, also });

export const COMMON: Common[] = [
  // Breads and rice
  { id: "roti", name: "Roti", unit: "roti", diet: "veg", art: "flat:#e2b878", uses: { atta: 35 }, also: "chapati, phulka, wheat" },
  { id: "roti-ghee", name: "Roti with ghee", unit: "roti", diet: "veg", art: "flat:#e2b878", uses: { atta: 35, ghee: 4 }, also: "chapati, wheat" },
  { id: "rice", name: "Cooked rice", unit: "bowl", diet: "veg", art: "rice:#faf6ec", uses: { rice: 50 }, also: "chawal, steamed" },
  { id: "jeera-rice", name: "Jeera rice", unit: "bowl", diet: "veg", art: "rice:#faf0d6", uses: { rice: 50, ghee: 5 }, also: "cumin" },
  { id: "naan", name: "Naan", unit: "naan", diet: "veg", art: "flat:#eccf98", per100: [311, 11.1, 50.2, 7.28], fdc: 2707613, g: 90, has: ["gluten", "milk"], also: "wheat, maida" },
  { id: "paratha", name: "Plain paratha", unit: "paratha", diet: "veg", art: "flat:#d9a95c", per100: [326, 6.36, 45.4, 13.2], fdc: 2707715, g: 80, has: ["gluten"], also: "wheat" },
  { id: "aloo-paratha", name: "Aloo paratha", unit: "paratha", diet: "veg", art: "flat:#d9a04c", uses: { atta: 50, potato: 70, oil: 8 }, also: "potato, wheat" },
  { id: "puri", name: "Puri", unit: "puri", diet: "veg", art: "flat:#e0a448", per100: [409, 6.84, 39.2, 24.9], fdc: 2707714, g: 25, has: ["gluten"], also: "poori, wheat" },
  { id: "white-bread", name: "White bread", unit: "slice", diet: "veg", art: "sandwich:#f3e3c0", per100: [267, 9.43, 49.2, 3.59], fdc: 2707598, g: 28, has: ["gluten"], also: "toast, wheat" },
  { id: "brown-bread", name: "Whole wheat bread", unit: "slice", diet: "veg", art: "sandwich:#c99a5b", uses: { bread: 35 }, g: 35, also: "brown bread, toast" },
  { id: "bread-butter", name: "Bread and butter", unit: "slice", diet: "veg", art: "sandwich:#e6b657", uses: { bread: 35, butter: 7 }, also: "toast" },
  // Breakfast
  { id: "idli", name: "Plain idli", unit: "idli", diet: "veg", art: "idli:#fff", uses: { rice: 13, urad: 5 }, also: "south indian" },
  { id: "dosa", name: "Plain dosa", unit: "dosa", diet: "veg", art: "flat:#dfa04b", uses: { rice: 32, urad: 11, oil: 5 }, also: "south indian" },
  { id: "masala-dosa", name: "Masala dosa", unit: "dosa", diet: "veg", art: "flat:#d98f3a", uses: { rice: 40, urad: 13, potato: 90, onion: 20, oil: 14 }, also: "south indian, potato" },
  { id: "upma", name: "Rava upma", unit: "bowl", diet: "veg", art: "rice:#f0dfae", uses: { sooji: 50, onion: 25, peas: 15, oil: 8 }, also: "sooji, suji" },
  { id: "poha", name: "Plain poha", unit: "bowl", diet: "veg", art: "rice:#f0cf5a", uses: { poha: 50, onion: 30, peanut: 8, oil: 7 }, also: "flattened rice" },
  { id: "cornflakes", name: "Corn flakes, dry", unit: "bowl", diet: "veg", art: "salad:#e8b54a", per100: [365, 6.4, 79.5, 1.6], fdc: 2708453, g: 30, has: ["gluten"], also: "cereal" },
  { id: "boiled-egg", name: "Boiled egg", unit: "egg", diet: "egg", art: "egg:#fff", uses: { egg: 50 }, g: 50, also: "anda" },
  { id: "egg-white", name: "Boiled egg white", unit: "egg white", diet: "egg", art: "egg:#fff", uses: { eggw: 33 }, g: 33, also: "anda" },
  { id: "fried-egg", name: "Fried egg", unit: "egg", diet: "egg", art: "egg:#fff", uses: { egg: 50, oil: 4 }, also: "half fry, anda" },
  { id: "omelette", name: "Two-egg omelette", unit: "omelette", diet: "egg", art: "egg:#f5cf4e", uses: { egg: 100, onion: 20, tomato: 15, oil: 6 }, also: "omelet, anda" },
  // Dal, sabzi and curries
  { id: "dal", name: "Home-style dal", unit: "bowl", diet: "veg", art: "curry:#e9c04a", uses: { toor: 35, tomato: 20, onion: 15, ghee: 4 }, also: "daal, lentil" },
  { id: "aloo-sabzi", name: "Aloo sabzi", unit: "bowl", diet: "veg", art: "curry:#d9a13a", uses: { potato: 150, onion: 20, tomato: 20, oil: 8 }, also: "potato curry" },
  { id: "aloo-gobi", name: "Aloo gobi", unit: "bowl", diet: "veg", art: "curry:#dcb04a", uses: { potato: 70, cauli: 100, onion: 20, tomato: 20, oil: 8 }, also: "cauliflower, potato" },
  { id: "mixed-veg", name: "Mixed vegetable sabzi", unit: "bowl", diet: "veg", art: "curry:#a9a84a", uses: { carrot: 35, beansg: 35, peas: 30, cauli: 40, potato: 30, onion: 20, oil: 8 }, also: "bhaji" },
  { id: "chole", name: "Restaurant-style chole", unit: "bowl", diet: "veg", art: "curry:#a5562a", uses: { kabuli: 50, onion: 40, tomato: 50, oil: 12 }, also: "chickpeas, chana masala" },
  { id: "paneer-butter", name: "Paneer butter masala", unit: "bowl", diet: "veg", art: "curry:#e2703a", uses: { paneer: 90, tomato: 100, onion: 40, cashew: 10, butter: 12, cream: 20, oil: 5 }, also: "paneer makhani" },
  { id: "soya-butter", name: "Soya butter masala", unit: "bowl", diet: "veg", art: "curry:#d9652f", uses: { soyach: 30, tomato: 100, onion: 40, cashew: 10, butter: 12, cream: 20, oil: 5 }, also: "soya chunks, meal maker, soy" },
  { id: "soya-masala", name: "Home-style soya masala", unit: "bowl", diet: "veg", art: "curry:#a5562a", uses: { soyach: 30, onion: 50, tomato: 50, oil: 8 }, also: "soya chunks, meal maker, soy, sabzi" },
  { id: "butter-chicken", name: "Butter chicken", unit: "bowl", diet: "nonveg", art: "curry:#e2703a", uses: { thigh: 130, tomato: 100, onion: 30, curd: 20, cashew: 8, butter: 12, cream: 20, oil: 5 }, also: "murgh makhani" },
  { id: "chicken-curry", name: "Restaurant chicken curry", unit: "bowl", diet: "nonveg", art: "curry:#b9512a", uses: { thigh: 130, onion: 60, tomato: 60, curd: 20, oil: 15 } },
  { id: "veg-biryani", name: "Vegetable biryani", unit: "plate", diet: "veg", art: "rice:#e8b04a", per100: [109, 1.93, 17.9, 3.2], fdc: 2708985, g: 300, also: "pulao, rice" },
  { id: "chicken-biryani", name: "Chicken biryani", unit: "plate", diet: "nonveg", art: "rice:#e39a3a", per100: [104, 7.15, 13.6, 2.38], fdc: 2706538, g: 300, also: "rice" },
  { id: "curd-rice", name: "Curd rice", unit: "bowl", diet: "veg", art: "rice:#faf6ec", uses: { rice: 40, curd: 120, oil: 3 }, also: "dahi, south indian" },
  { id: "curd", name: "Curd", unit: "bowl", diet: "veg", art: "drink:#faf6ec", uses: { curd: 150 }, g: 150, also: "dahi, yogurt" },
  { id: "raita", name: "Raita", unit: "bowl", diet: "veg", art: "drink:#eef0dc", uses: { curd: 120, cucumber: 30, onion: 10 }, also: "dahi" },
  { id: "salad", name: "Green salad", unit: "bowl", diet: "veg", art: "salad:#8fae4a", uses: { cucumber: 80, tomato: 60, carrot: 30, lemon: 5 } },
  { id: "paneer", name: "Paneer, plain", unit: "piece", diet: "veg", art: "snack:#fff6e2", uses: { paneer: 25 }, g: 25 },
  { id: "grilled-chicken", name: "Grilled chicken breast", unit: "piece", diet: "nonveg", art: "snack:#d8612a", uses: { chicken: 120, oil: 3 } },
  // Snacks and eating out
  { id: "samosa", name: "Samosa", unit: "samosa", diet: "veg", art: "snack:#d49a42", per100: [310, 5.14, 33.2, 17.5], fdc: 2708730, g: 100, has: ["gluten"], also: "potato" },
  { id: "pakora", name: "Onion pakora", unit: "plate", diet: "veg", art: "snack:#c9822f", uses: { besan: 40, onion: 60, oil: 18 }, also: "bhajiya, pakoda" },
  { id: "vada-pav", name: "Vada pav", unit: "piece", diet: "veg", art: "sandwich:#e0a040", uses: { pav: 45, potato: 70, besan: 15, oil: 10 }, also: "potato" },
  { id: "pav-bhaji", name: "Pav bhaji, with 2 pav", unit: "plate", diet: "veg", art: "sandwich:#d9612a", uses: { pav: 90, potato: 120, tomato: 80, peas: 30, onion: 40, butter: 20, oil: 5 } },
  { id: "momos", name: "Steamed momo, with meat", unit: "momo", diet: "nonveg", art: "idli:#f5ecd8", per100: [113, 6.9, 11.1, 4.6], fdc: 2708708, g: 25, has: ["gluten"], also: "dumpling, chicken, pork, wonton" },
  { id: "instant-noodles", name: "Instant noodles, 1 pack", unit: "pack", diet: "veg", art: "rice:#e9c45a", per100: [440, 10.2, 60.3, 17.6], fdc: 171177, g: 70, has: ["gluten"], also: "maggi, ramen" },
  { id: "fried-rice", name: "Vegetable fried rice", unit: "bowl", diet: "egg", art: "rice:#e8cf8a", per100: [174, 3.84, 32.5, 3.19], fdc: 2708951, g: 166, has: ["egg", "soya"], also: "chinese" },
  { id: "chicken-fried-rice", name: "Chicken fried rice", unit: "bowl", diet: "nonveg", art: "rice:#e0b86a", per100: [173, 7.28, 27.6, 3.66], fdc: 2708953, g: 198, has: ["egg", "soya"], also: "chinese" },
  { id: "pizza", name: "Cheese pizza", unit: "slice", diet: "veg", art: "sandwich:#e8a83a", per100: [266, 11.4, 33.3, 9.69], fdc: 2708615, g: 63, has: ["gluten", "milk"], also: "margherita" },
  { id: "veg-burger", name: "Veg burger", unit: "burger", diet: "veg", art: "sandwich:#c98a3a", per100: [224, 13, 30.8, 5.2], fdc: 2707481, g: 160, has: ["gluten", "soya", "egg"], also: "veggie" },
  { id: "fries", name: "French fries", unit: "small serving", diet: "veg", art: "snack:#eebf4a", per100: [312, 3.43, 41.4, 14.7], fdc: 2709461, g: 110, also: "potato, chips" },
  { id: "chips", name: "Potato chips", unit: "small packet", diet: "veg", art: "snack:#f0cf6a", per100: [532, 6.39, 53.8, 34], fdc: 2709422, g: 28, also: "crisps, wafers" },
  { id: "popcorn", name: "Plain popcorn", unit: "cup", diet: "veg", art: "salad:#f7ecc8", per100: [387, 12.9, 77.8, 4.54], fdc: 167959, g: 8, also: "corn" },
  { id: "cookie", name: "Butter biscuit", unit: "biscuit", diet: "veg", art: "balls:#d9a55a", per100: [464, 5.35, 67.3, 19.6], fdc: 2707970, g: 10, has: ["gluten", "milk"], also: "cookie" },
  { id: "chana-roast", name: "Roasted chana", unit: "handful", diet: "veg", art: "salad:#c79a4c", uses: { kala: 30 }, g: 30, also: "chickpeas" },
  plain("almonds", "Almonds", "handful", "balls:#a8703c", "almond", 15, "badam, 12 almonds"),
  plain("peanuts", "Peanuts", "handful", "balls:#c99a5b", "peanut", 30, "moongphali"),
  plain("cashews", "Cashews", "handful", "balls:#ecd6a8", "cashew", 15, "kaju"),
  plain("walnuts", "Walnuts", "handful", "balls:#a5784a", "walnut", 15, "akhrot"),
  plain("peanut-butter", "Peanut butter", "tablespoon", "balls:#b9803c", "pb", 16),
  // Sweets
  { id: "barfi", name: "Barfi", unit: "piece", diet: "veg", art: "balls:#f0dfae", per100: [284, 5.42, 40.4, 11.4], fdc: 2705700, g: 35, has: ["milk"], also: "burfi, mithai, sweet" },
  { id: "kheer", name: "Rice kheer", unit: "small bowl", diet: "veg", art: "drink:#faf0d6", uses: { milk: 180, rice: 12, sugar: 15, cashew: 4 }, also: "payasam, sweet" },
  { id: "halwa", name: "Sooji halwa", unit: "small bowl", diet: "veg", art: "balls:#d99a3a", uses: { sooji: 25, ghee: 15, sugar: 25, cashew: 4 }, also: "sheera, sweet" },
  { id: "ice-cream", name: "Vanilla ice cream", unit: "small cup", diet: "veg", art: "drink:#fff3d6", per100: [207, 3.5, 23.6, 11], fdc: 2705630, g: 75, has: ["milk"], also: "dessert" },
  { id: "chocolate", name: "Milk chocolate", unit: "bar", diet: "veg", art: "balls:#6d3b1f", per100: [535, 7.65, 59.4, 29.7], fdc: 789222, g: 44, has: ["milk"], also: "sweet" },
  { id: "cake", name: "Chocolate cake with icing", unit: "slice", diet: "egg", art: "balls:#5a3220", per100: [345, 3.29, 52.2, 15.2], fdc: 2707866, g: 80, has: ["gluten", "milk", "egg"], also: "pastry, dessert" },
  plain("sugar", "Sugar", "teaspoon", "balls:#fff", "sugar", 4),
  plain("ghee", "Ghee", "teaspoon", "drink:#f0c95a", "ghee", 4.5),
  plain("dates", "Dates", "date", "balls:#6d3b1f", "dates", 8, "khajur"),
  // Fruit
  plain("banana", "Banana", "banana", "banana:#f5dd4b", "banana", 100, "kela"),
  { id: "apple", name: "Apple", unit: "apple", diet: "veg", art: "balls:#d9434a", per100: [52, 0.26, 13.8, 0.17], fdc: 171688, g: 182, also: "seb, fruit" },
  { id: "orange", name: "Orange", unit: "orange", diet: "veg", art: "balls:#f09a2e", per100: [47, 0.94, 11.8, 0.12], fdc: 169097, g: 131, also: "santra, fruit" },
  plain("mango", "Mango", "bowl", "balls:#f5b52e", "mango", 165, "aam, fruit"),
  { id: "grapes", name: "Grapes", unit: "bowl", diet: "veg", art: "balls:#8fae4a", per100: [69, 0.72, 18.1, 0.16], fdc: 174683, g: 151, also: "angoor, fruit" },
  { id: "papaya", name: "Papaya", unit: "bowl", diet: "veg", art: "balls:#f08a3a", per100: [43, 0.47, 10.8, 0.26], fdc: 169926, g: 145, also: "papita, fruit" },
  { id: "guava", name: "Guava", unit: "guava", diet: "veg", art: "balls:#b9cf6a", per100: [68, 2.55, 14.3, 0.95], fdc: 173044, g: 55, also: "amrood, fruit" },
  { id: "watermelon", name: "Watermelon", unit: "bowl", diet: "veg", art: "balls:#e8505a", per100: [30, 0.61, 7.55, 0.15], fdc: 167765, g: 152, also: "tarbooz, fruit" },
  { id: "pomegranate", name: "Pomegranate seeds", unit: "small bowl", diet: "veg", art: "balls:#c22f45", per100: [83, 1.67, 18.7, 1.17], fdc: 169134, g: 87, also: "anar, fruit" },
  { id: "pineapple", name: "Pineapple", unit: "bowl", diet: "veg", art: "balls:#f2cf4a", per100: [50, 0.54, 13.1, 0.12], fdc: 169124, g: 165, also: "ananas, fruit" },
  // Drinks
  { id: "chai", name: "Chai with milk and sugar", unit: "cup", diet: "veg", art: "drink:#c98a4a", uses: { milk: 80, sugar: 8 }, also: "tea" },
  { id: "chai-plain", name: "Chai with milk, no sugar", unit: "cup", diet: "veg", art: "drink:#c98a4a", uses: { milk: 80 }, also: "tea" },
  { id: "coffee", name: "Milk coffee with sugar", unit: "cup", diet: "veg", art: "drink:#a5713c", uses: { milk: 120, sugar: 8 } },
  { id: "milk", name: "Low-fat milk", unit: "glass", diet: "veg", art: "drink:#ffffff", uses: { milk: 258 }, g: 258, also: "doodh" },
  { id: "chaas", name: "Chaas", unit: "glass", diet: "veg", art: "drink:#f7f4e6", uses: { curd: 80 }, also: "buttermilk, dahi" },
  { id: "sweet-lassi", name: "Sweet lassi", unit: "glass", diet: "veg", art: "drink:#faf6ec", uses: { curd: 200, sugar: 16 }, also: "dahi" },
  { id: "whey", name: "Whey shake with water", unit: "scoop", diet: "veg", art: "drink:#e8d3b0", uses: { whey: 30 }, also: "protein powder" },
  { id: "cola", name: "Cola", unit: "glass", diet: "veg", art: "drink:#4a2a1c", per100: [42, 0, 10.4, 0.25], fdc: 174852, g: 250, also: "soft drink, cold drink, coke, pepsi" },
  { id: "orange-juice", name: "Orange juice", unit: "glass", diet: "veg", art: "drink:#f5a52e", per100: [47, 0.77, 10.2, 0.34], fdc: 2709186, g: 248, also: "fruit" },
  { id: "beer", name: "Beer", unit: "glass", diet: "veg", art: "drink:#e8b03a", per100: [43, 0.46, 3.55, 0], fdc: 2710616, g: 330, has: ["gluten"], also: "alcohol" },
];

const byId = new Map(COMMON.map((c) => [c.id, c]));
export const getCommon = (id: string) => byId.get(id);

/** Nutrition for one unit. */
export function commonMacros(c: Common): Macros {
  if ("per100" in c) { const [kcal, protein, carbs, fat] = c.per100; return add(NONE, { kcal, protein, carbs, fat }, c.g / 100); }
  return Object.entries(c.uses).reduce((sum, [id, g]) => { const [kcal, protein, carbs, fat] = food(id).per100; return add(sum, { kcal, protein, carbs, fat }, g / 100); }, NONE);
}

/** True when it matches someone's food choices. Everything can still be logged, because people log what they really ate. */
export function suits(c: Common, diet: Diet, avoid: Avoid): boolean {
  const uses = "uses" in c ? c.uses : {}, has = "per100" in c ? c.has ?? [] : [];
  if (avoid.includes("onion-garlic") && Object.keys(uses).some((id) => FOODS[id as FoodId] && food(id).has?.includes("onion-garlic"))) return false;
  if (has.some((group) => avoid.includes(group))) return false;
  return allowed({ name: `${c.name}, ${c.also ?? ""}, ${has.join(", ")}`, uses, diet: c.diet }, diet, avoid.filter((a) => a !== "onion-garlic"));
}

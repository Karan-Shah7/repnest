// Everyday foods for the food log, for one usual portion. No page code here.
// "per100" is [kcal, protein, carbs, fat] from the USDA record in "fdc". "uses" is worked out from typical ingredients, in grams for one unit.
// "g" is the weight of one unit as eaten. For cooked dishes it is a typical figure.
import { FOODS, type FoodId } from "./foods.ts";
import { type Avoid, type Macros, NONE, add, allowed, food } from "./recipes.ts";
import { type Line, MORE, type Per100, type Source } from "./more-foods.ts";
import type { Diet } from "./profile.ts";

type Known = { per100: Per100; fdc: Source; g: number; has?: string[] };
type Mixed = { uses: Partial<Record<FoodId, number>>; g?: number };
export type Common = { id: string; name: string; unit: string; diet: Diet; art: string; also?: string } & (Known | Mixed);

const plain = (id: string, name: string, unit: string, art: string, from: FoodId, g: number, also = ""): Common => ({ id, name, unit, diet: "veg", art, uses: { [from]: g }, g, also });

const GROUP: Record<string, string> = { e: "egg", m: "milk", g: "gluten", n: "nuts", p: "peanuts", s: "soya", o: "onion-garlic" };
function fromLine(line: Line): Common {
  const [id, name, unit, has, art, g, names, figures, fdc] = line;
  const base = { id, name, unit, art, g, also: names.replaceAll("|", ", "), diet: (has.includes("x") ? "nonveg" : has.includes("e") ? "egg" : "veg") as Diet };
  return Array.isArray(figures) ? { ...base, per100: figures, fdc: fdc!, has: [...has].flatMap((c) => GROUP[c] ?? []) } : { ...base, uses: figures };
}

export const COMMON: Common[] = [
  // Breads and rice
  { id: "roti", name: "Roti", unit: "roti", diet: "veg", art: "flat:#e2b878", uses: { atta: 35 }, g: 45, also: "chapati, phulka, wheat" },
  { id: "roti-ghee", name: "Roti with ghee", unit: "roti", diet: "veg", art: "flat:#e2b878", uses: { atta: 35, ghee: 4 }, g: 48, also: "chapati, wheat" },
  { id: "rice", name: "Cooked rice", unit: "bowl", diet: "veg", art: "rice:#faf6ec", uses: { rice: 50 }, g: 150, also: "chawal, steamed" },
  { id: "jeera-rice", name: "Jeera rice", unit: "bowl", diet: "veg", art: "rice:#faf0d6", uses: { rice: 50, ghee: 5 }, g: 150, also: "cumin" },
  { id: "naan", name: "Naan", unit: "naan", diet: "veg", art: "flat:#eccf98", per100: [311, 11.1, 50.2, 7.28], fdc: 2707613, g: 90, has: ["gluten", "milk"], also: "wheat, maida" },
  { id: "paratha", name: "Plain paratha", unit: "paratha", diet: "veg", art: "flat:#d9a95c", per100: [326, 6.36, 45.4, 13.2], fdc: 2707715, g: 80, has: ["gluten"], also: "wheat" },
  { id: "aloo-paratha", name: "Aloo paratha", unit: "paratha", diet: "veg", art: "flat:#d9a04c", uses: { atta: 50, potato: 70, oil: 8 }, g: 120, also: "potato, wheat" },
  { id: "puri", name: "Puri", unit: "puri", diet: "veg", art: "flat:#e0a448", per100: [409, 6.84, 39.2, 24.9], fdc: 2707714, g: 25, has: ["gluten"], also: "poori, wheat" },
  { id: "white-bread", name: "White bread", unit: "slice", diet: "veg", art: "sandwich:#f3e3c0", per100: [267, 9.43, 49.2, 3.59], fdc: 2707598, g: 28, has: ["gluten"], also: "toast, wheat" },
  { id: "brown-bread", name: "Whole wheat bread", unit: "slice", diet: "veg", art: "sandwich:#c99a5b", uses: { bread: 35 }, g: 35, also: "brown bread, toast" },
  { id: "bread-butter", name: "Bread and butter", unit: "slice", diet: "veg", art: "sandwich:#e6b657", uses: { bread: 35, butter: 7 }, g: 42, also: "toast" },
  { id: "tandoori-roti", name: "Tandoori roti", unit: "roti", diet: "veg", art: "flat:#d9a55a", uses: { atta: 50 }, g: 60, also: "wheat" },
  { id: "missi-roti", name: "Missi roti", unit: "roti", diet: "veg", art: "flat:#d9a441", uses: { atta: 25, besan: 20, onion: 5, oil: 3 }, g: 60, also: "wheat, gram flour" },
  { id: "makki-roti", name: "Makki ki roti", unit: "roti", diet: "veg", art: "flat:#ecc14e", uses: { makki: 50, ghee: 3 }, g: 75, also: "maize, corn" },
  { id: "bajra-roti", name: "Bajra roti", unit: "roti", diet: "veg", art: "flat:#b09a7a", uses: { bajra: 40 }, g: 60, also: "bhakri, rotla, millet" },
  { id: "jowar-roti", name: "Jowar roti", unit: "roti", diet: "veg", art: "flat:#d9c8a5", uses: { jowar: 40 }, g: 60, also: "bhakri, millet" },
  { id: "bhatura", name: "Bhatura", unit: "bhatura", diet: "veg", art: "flat:#e6ae52", uses: { maida: 50, curd: 10, oil: 12 }, g: 80, also: "bhature" },
  { id: "pav", name: "Pav", unit: "pav", diet: "veg", art: "sandwich:#d9a05a", uses: { pav: 45 }, g: 45, also: "bread roll, bun" },
  { id: "gobi-paratha", name: "Gobi paratha", unit: "paratha", diet: "veg", art: "flat:#d9a65a", uses: { atta: 50, cauli: 60, oil: 8 }, g: 120, also: "cauliflower, wheat" },
  { id: "paneer-paratha", name: "Paneer paratha", unit: "paratha", diet: "veg", art: "flat:#deb068", uses: { atta: 50, paneer: 40, oil: 8 }, g: 120, also: "wheat" },
  { id: "thepla", name: "Methi thepla", unit: "thepla", diet: "veg", art: "flat:#c9a441", uses: { atta: 30, besan: 5, methi: 15, oil: 5 }, g: 45, also: "gujarati, methi paratha" },
  { id: "pulao", name: "Vegetable pulao", unit: "bowl", diet: "veg", art: "rice:#f0dc9a", uses: { rice: 55, peas: 20, carrot: 20, onion: 15, oil: 7 }, g: 200, also: "pulav, rice" },
  { id: "khichdi", name: "Khichdi", unit: "bowl", diet: "veg", art: "rice:#ecd07a", uses: { rice: 30, moong: 25, ghee: 6 }, g: 230, also: "dal, rice" },
  { id: "lemon-rice", name: "Lemon rice", unit: "bowl", diet: "veg", art: "rice:#f2d95a", uses: { rice: 50, peanut: 8, lemon: 8, oil: 8 }, g: 165, also: "chitranna, south indian" },
  { id: "mutton-biryani", name: "Mutton biryani", unit: "plate", diet: "nonveg", art: "rice:#d98f3a", uses: { rice: 85, mutton: 110, onion: 40, curd: 20, ghee: 12, oil: 5 }, g: 350, also: "rice" },
  { id: "egg-biryani", name: "Egg biryani", unit: "plate", diet: "egg", art: "rice:#ecb44a", uses: { rice: 75, egg: 100, onion: 40, oil: 14 }, g: 330, also: "rice, anda" },
  // Breakfast
  { id: "idli", name: "Plain idli", unit: "idli", diet: "veg", art: "idli:#fff", uses: { rice: 13, urad: 5 }, g: 40, also: "south indian" },
  { id: "dosa", name: "Plain dosa", unit: "dosa", diet: "veg", art: "flat:#dfa04b", uses: { rice: 32, urad: 11, oil: 5 }, g: 85, also: "south indian" },
  { id: "masala-dosa", name: "Masala dosa", unit: "dosa", diet: "veg", art: "flat:#d98f3a", uses: { rice: 40, urad: 13, potato: 90, onion: 20, oil: 14 }, g: 180, also: "south indian, potato" },
  { id: "upma", name: "Rava upma", unit: "bowl", diet: "veg", art: "rice:#f0dfae", uses: { sooji: 50, onion: 25, peas: 15, oil: 8 }, g: 200, also: "sooji, suji" },
  { id: "poha", name: "Plain poha", unit: "bowl", diet: "veg", art: "rice:#f0cf5a", uses: { poha: 50, onion: 30, peanut: 8, oil: 7 }, g: 170, also: "flattened rice" },
  { id: "uttapam", name: "Onion uttapam", unit: "uttapam", diet: "veg", art: "flat:#ecc88a", uses: { rice: 45, urad: 15, onion: 30, tomato: 15, oil: 6 }, g: 150, also: "south indian" },
  { id: "medu-vada", name: "Medu vada", unit: "vada", diet: "veg", art: "balls:#c98a3a", uses: { urad: 22, oil: 6 }, g: 45, also: "south indian, vadai" },
  { id: "appam", name: "Appam", unit: "appam", diet: "veg", art: "flat:#fbf3e0", uses: { rice: 35, coconut: 5, sugar: 2 }, g: 70, also: "kerala, south indian" },
  { id: "pongal", name: "Ven pongal", unit: "bowl", diet: "veg", art: "rice:#f0dca0", uses: { rice: 35, moong: 15, ghee: 10, cashew: 4 }, g: 200, also: "south indian" },
  { id: "besan-chilla", name: "Besan chilla", unit: "chilla", diet: "veg", art: "flat:#e6b84a", uses: { besan: 40, onion: 15, tomato: 15, oil: 5 }, g: 100, also: "cheela, pancake" },
  { id: "moong-chilla", name: "Moong dal chilla", unit: "chilla", diet: "veg", art: "flat:#c9b85a", uses: { moong: 40, onion: 10, oil: 5 }, g: 100, also: "cheela, pancake" },
  { id: "sabudana", name: "Sabudana khichdi", unit: "bowl", diet: "veg", art: "rice:#f3e6c8", uses: { sabudana: 50, potato: 40, peanut: 15, oil: 8 }, g: 180, also: "sago, fasting" },
  { id: "dhokla", name: "Dhokla", unit: "piece", diet: "veg", art: "snack:#f0d05a", uses: { besan: 12, sugar: 1, oil: 1.5 }, g: 35, also: "khaman, gujarati" },
  { id: "misal-pav", name: "Misal pav, with 2 pav", unit: "plate", diet: "veg", art: "curry:#c9512a", uses: { moth: 35, onion: 30, tomato: 30, besan: 10, oil: 16, pav: 90 }, g: 350, also: "maharashtrian, matki" },
  { id: "cornflakes", name: "Corn flakes, dry", unit: "bowl", diet: "veg", art: "salad:#e8b54a", per100: [365, 6.4, 79.5, 1.6], fdc: 2708453, g: 30, has: ["gluten"], also: "cereal" },
  { id: "boiled-egg", name: "Boiled egg", unit: "egg", diet: "egg", art: "egg:#fff", uses: { egg: 50 }, g: 50, also: "anda" },
  { id: "egg-white", name: "Boiled egg white", unit: "egg white", diet: "egg", art: "egg:#fff", uses: { eggw: 33 }, g: 33, also: "anda" },
  { id: "fried-egg", name: "Fried egg", unit: "egg", diet: "egg", art: "egg:#fff", uses: { egg: 50, oil: 4 }, g: 50, also: "half fry, anda" },
  { id: "omelette", name: "Two-egg omelette", unit: "omelette", diet: "egg", art: "egg:#f5cf4e", uses: { egg: 100, onion: 20, tomato: 15, oil: 6 }, g: 125, also: "omelet, anda" },
  // Dal, sabzi and curries
  { id: "dal", name: "Home-style dal", unit: "bowl", diet: "veg", art: "curry:#e9c04a", uses: { toor: 35, tomato: 20, onion: 15, ghee: 4 }, g: 180, also: "daal, lentil" },
  { id: "dal-makhani", name: "Dal makhani", unit: "bowl", diet: "veg", art: "curry:#7a3f28", uses: { uradw: 35, rajma: 8, tomato: 40, onion: 20, butter: 10, cream: 15 }, g: 200, also: "black dal" },
  { id: "sambar", name: "Sambar", unit: "bowl", diet: "veg", art: "curry:#d9803a", uses: { toor: 20, carrot: 20, beansg: 15, tomato: 25, onion: 20, tamarind: 3, oil: 4 }, g: 200, also: "south indian, dal" },
  { id: "rasam", name: "Rasam", unit: "bowl", diet: "veg", art: "curry:#c9602f", uses: { toor: 5, tomato: 40, tamarind: 4, oil: 3 }, g: 200, also: "south indian, soup" },
  { id: "kadhi", name: "Kadhi", unit: "bowl", diet: "veg", art: "curry:#f0cf6a", uses: { curd: 100, besan: 12, oil: 5 }, g: 200, also: "dahi" },
  { id: "kadhi-pakora", name: "Kadhi pakora", unit: "bowl", diet: "veg", art: "curry:#ecc04a", uses: { curd: 100, besan: 30, onion: 15, oil: 12 }, g: 220, also: "dahi, punjabi kadhi" },
  { id: "rajma", name: "Rajma", unit: "bowl", diet: "veg", art: "curry:#8f3a2a", uses: { rajma: 45, onion: 40, tomato: 50, oil: 8 }, g: 200, also: "kidney beans, rajma masala" },
  { id: "kala-chana", name: "Kala chana curry", unit: "bowl", diet: "veg", art: "curry:#6d452a", uses: { kala: 40, onion: 30, tomato: 40, oil: 7 }, g: 200, also: "black chickpeas" },
  { id: "lobia", name: "Lobia curry", unit: "bowl", diet: "veg", art: "curry:#b5793c", uses: { lobia: 40, onion: 30, tomato: 40, oil: 7 }, g: 200, also: "black eyed peas, chawli" },
  { id: "aloo-sabzi", name: "Aloo sabzi", unit: "bowl", diet: "veg", art: "curry:#d9a13a", uses: { potato: 150, onion: 20, tomato: 20, oil: 8 }, g: 180, also: "potato curry" },
  { id: "aloo-gobi", name: "Aloo gobi", unit: "bowl", diet: "veg", art: "curry:#dcb04a", uses: { potato: 70, cauli: 100, onion: 20, tomato: 20, oil: 8 }, g: 180, also: "cauliflower, potato" },
  { id: "mixed-veg", name: "Mixed vegetable sabzi", unit: "bowl", diet: "veg", art: "curry:#a9a84a", uses: { carrot: 35, beansg: 35, peas: 30, cauli: 40, potato: 30, onion: 20, oil: 8 }, g: 180, also: "bhaji" },
  { id: "bhindi", name: "Bhindi masala", unit: "bowl", diet: "veg", art: "curry:#6f9a3f", uses: { okra: 130, onion: 25, oil: 9 }, g: 120, also: "okra, lady finger, sabzi" },
  { id: "baingan-bharta", name: "Baingan bharta", unit: "bowl", diet: "veg", art: "curry:#8a5a3a", uses: { brinjal: 200, onion: 30, tomato: 40, oil: 10 }, g: 180, also: "eggplant, brinjal, sabzi" },
  { id: "karela-sabzi", name: "Karela sabzi", unit: "bowl", diet: "veg", art: "curry:#6d8a3a", uses: { karela: 100, onion: 30, oil: 10 }, g: 110, also: "bitter gourd" },
  { id: "lauki-sabzi", name: "Lauki sabzi", unit: "bowl", diet: "veg", art: "curry:#b9cf7a", uses: { lauki: 200, tomato: 30, oil: 6 }, g: 200, also: "bottle gourd, dudhi" },
  { id: "cabbage-sabzi", name: "Cabbage sabzi", unit: "bowl", diet: "veg", art: "curry:#d9d58a", uses: { cabbage: 150, peas: 20, oil: 7 }, g: 140, also: "patta gobi, poriyal" },
  { id: "beans-sabzi", name: "French beans sabzi", unit: "bowl", diet: "veg", art: "curry:#7fa84a", uses: { beansg: 130, coconut: 8, oil: 6 }, g: 130, also: "poriyal, green beans" },
  { id: "kaddu-sabzi", name: "Pumpkin sabzi", unit: "bowl", diet: "veg", art: "curry:#e89a3a", uses: { kaddu: 180, oil: 7 }, g: 160, also: "kaddu" },
  { id: "aloo-matar", name: "Aloo matar", unit: "bowl", diet: "veg", art: "curry:#d9883a", uses: { potato: 100, peas: 50, onion: 30, tomato: 50, oil: 8 }, g: 210, also: "potato, green peas" },
  { id: "mushroom-masala", name: "Mushroom masala", unit: "bowl", diet: "veg", art: "curry:#a5683a", uses: { mushroom: 100, peas: 40, onion: 40, tomato: 50, oil: 10 }, g: 200, also: "matar mushroom" },
  { id: "sarson-saag", name: "Sarson ka saag", unit: "bowl", diet: "veg", art: "curry:#4f7a35", uses: { mustardg: 150, spinach: 60, onion: 20, makki: 5, ghee: 8 }, g: 200, also: "mustard greens" },
  { id: "chole", name: "Restaurant-style chole", unit: "bowl", diet: "veg", art: "curry:#a5562a", uses: { kabuli: 50, onion: 40, tomato: 50, oil: 12 }, g: 180, also: "chickpeas, chana masala" },
  { id: "paneer-butter", name: "Paneer butter masala", unit: "bowl", diet: "veg", art: "curry:#e2703a", uses: { paneer: 90, tomato: 100, onion: 40, cashew: 10, butter: 12, cream: 20, oil: 5 }, g: 220, also: "paneer makhani" },
  { id: "palak-paneer", name: "Palak paneer", unit: "bowl", diet: "veg", art: "curry:#4f8a3f", uses: { spinach: 150, paneer: 70, onion: 30, tomato: 20, cream: 10, oil: 8 }, g: 220, also: "spinach" },
  { id: "matar-paneer", name: "Matar paneer", unit: "bowl", diet: "veg", art: "curry:#d9703a", uses: { paneer: 70, peas: 50, tomato: 60, onion: 40, oil: 10 }, g: 220, also: "green peas, mutter" },
  { id: "kadai-paneer", name: "Kadai paneer", unit: "bowl", diet: "veg", art: "curry:#c9562f", uses: { paneer: 80, capsicum: 40, onion: 40, tomato: 60, oil: 12 }, g: 220, also: "karahi, capsicum" },
  { id: "paneer-bhurji", name: "Paneer bhurji", unit: "bowl", diet: "veg", art: "curry:#ecc35a", uses: { paneer: 80, onion: 30, tomato: 30, oil: 7 }, g: 140, also: "scrambled" },
  { id: "paneer-tikka", name: "Paneer tikka", unit: "piece", diet: "veg", art: "snack:#e08a3a", uses: { paneer: 30, curd: 5, capsicum: 5, onion: 5, oil: 1.5 }, g: 40, also: "tandoori" },
  { id: "malai-kofta", name: "Malai kofta", unit: "bowl", diet: "veg", art: "curry:#eab87a", uses: { paneer: 35, potato: 50, maida: 6, cashew: 12, cream: 20, onion: 30, tomato: 50, oil: 18 }, g: 220 },
  { id: "soya-butter", name: "Soya butter masala", unit: "bowl", diet: "veg", art: "curry:#d9652f", uses: { soyach: 30, tomato: 100, onion: 40, cashew: 10, butter: 12, cream: 20, oil: 5 }, g: 220, also: "soya chunks, meal maker, soy" },
  { id: "soya-masala", name: "Home-style soya masala", unit: "bowl", diet: "veg", art: "curry:#a5562a", uses: { soyach: 30, onion: 50, tomato: 50, oil: 8 }, g: 180, also: "soya chunks, meal maker, soy, sabzi" },
  { id: "butter-chicken", name: "Butter chicken", unit: "bowl", diet: "nonveg", art: "curry:#e2703a", uses: { thigh: 130, tomato: 100, onion: 30, curd: 20, cashew: 8, butter: 12, cream: 20, oil: 5 }, g: 230, also: "murgh makhani" },
  { id: "chicken-curry", name: "Restaurant chicken curry", unit: "bowl", diet: "nonveg", art: "curry:#b9512a", uses: { thigh: 130, onion: 60, tomato: 60, curd: 20, oil: 15 }, g: 220 },
  { id: "chicken-tikka", name: "Chicken tikka", unit: "piece", diet: "nonveg", art: "snack:#d8612a", uses: { thigh: 35, curd: 6, oil: 1.5 }, g: 30, also: "tandoori, kebab" },
  { id: "tandoori-chicken", name: "Tandoori chicken", unit: "piece", diet: "nonveg", art: "snack:#c9452a", uses: { thigh: 120, curd: 15, oil: 4 }, g: 110, also: "leg" },
  { id: "chilli-chicken", name: "Chilli chicken", unit: "bowl", diet: "nonveg", art: "curry:#a53a25", uses: { thigh: 110, cornflour: 10, capsicum: 30, onion: 30, soy: 8, oil: 16 }, g: 200, also: "chinese, chili" },
  { id: "chicken-keema", name: "Chicken keema", unit: "bowl", diet: "nonveg", art: "curry:#a5622f", uses: { mince: 110, peas: 20, onion: 40, tomato: 40, oil: 8 }, g: 190, also: "mince" },
  { id: "mutton-curry", name: "Mutton curry", unit: "bowl", diet: "nonveg", art: "curry:#8f3f25", uses: { mutton: 130, onion: 60, tomato: 50, oil: 15 }, g: 220, also: "rogan josh, goat, lamb" },
  { id: "fish-curry", name: "Fish curry", unit: "bowl", diet: "nonveg", art: "curry:#d9762f", uses: { fish: 120, onion: 40, tomato: 40, oil: 12 }, g: 220, also: "machli, seafood" },
  { id: "fish-fry", name: "Fish fry", unit: "piece", diet: "nonveg", art: "snack:#c9742f", uses: { fish: 90, sooji: 6, oil: 8 }, g: 90, also: "fried fish, seafood" },
  { id: "prawn-curry", name: "Prawn curry", unit: "bowl", diet: "nonveg", art: "curry:#e08a4a", uses: { prawn: 110, onion: 40, tomato: 30, cocomilk: 40, oil: 10 }, g: 220, also: "shrimp, seafood" },
  { id: "egg-curry", name: "Egg curry, with 2 eggs", unit: "bowl", diet: "egg", art: "curry:#c9702f", uses: { egg: 100, onion: 50, tomato: 50, oil: 10 }, g: 230, also: "anda curry" },
  { id: "egg-bhurji", name: "Egg bhurji", unit: "bowl", diet: "egg", art: "curry:#f0c84a", uses: { egg: 100, onion: 30, tomato: 20, oil: 7 }, g: 130, also: "scrambled egg, anda" },
  { id: "veg-biryani", name: "Vegetable biryani", unit: "plate", diet: "veg", art: "rice:#e8b04a", per100: [109, 1.93, 17.9, 3.2], fdc: 2708985, g: 300, also: "pulao, rice" },
  { id: "chicken-biryani", name: "Chicken biryani", unit: "plate", diet: "nonveg", art: "rice:#e39a3a", per100: [104, 7.15, 13.6, 2.38], fdc: 2706538, g: 300, also: "rice" },
  { id: "curd-rice", name: "Curd rice", unit: "bowl", diet: "veg", art: "rice:#faf6ec", uses: { rice: 40, curd: 120, oil: 3 }, g: 220, also: "dahi, south indian" },
  { id: "curd", name: "Curd", unit: "bowl", diet: "veg", art: "drink:#faf6ec", uses: { curd: 150 }, g: 150, also: "dahi, yogurt" },
  { id: "raita", name: "Raita", unit: "bowl", diet: "veg", art: "drink:#eef0dc", uses: { curd: 120, cucumber: 30, onion: 10 }, g: 150, also: "dahi" },
  { id: "salad", name: "Green salad", unit: "bowl", diet: "veg", art: "salad:#8fae4a", uses: { cucumber: 80, tomato: 60, carrot: 30, lemon: 5 }, g: 175 },
  { id: "paneer", name: "Paneer, plain", unit: "piece", diet: "veg", art: "snack:#fff6e2", uses: { paneer: 25 }, g: 25 },
  { id: "grilled-chicken", name: "Grilled chicken breast", unit: "piece", diet: "nonveg", art: "snack:#d8612a", uses: { chicken: 120, oil: 3 }, g: 100 },
  // Snacks and eating out
  { id: "samosa", name: "Samosa", unit: "samosa", diet: "veg", art: "snack:#d49a42", per100: [310, 5.14, 33.2, 17.5], fdc: 2708730, g: 100, has: ["gluten"], also: "potato" },
  { id: "pakora", name: "Onion pakora", unit: "plate", diet: "veg", art: "snack:#c9822f", uses: { besan: 40, onion: 60, oil: 18 }, g: 110, also: "bhajiya, pakoda" },
  { id: "kachori", name: "Dal kachori", unit: "kachori", diet: "veg", art: "snack:#c98a3a", uses: { maida: 25, moong: 10, oil: 12 }, g: 60 },
  { id: "aloo-tikki", name: "Aloo tikki", unit: "tikki", diet: "veg", art: "snack:#c98f3f", uses: { potato: 70, cornflour: 4, oil: 7 }, g: 80, also: "potato, cutlet" },
  { id: "paneer-pakora", name: "Paneer pakora", unit: "piece", diet: "veg", art: "snack:#d9a03f", uses: { paneer: 20, besan: 10, oil: 6 }, g: 40, also: "pakoda, bhajiya" },
  { id: "pani-puri", name: "Pani puri", unit: "puri", diet: "veg", art: "balls:#d9b05a", uses: { sooji: 4, potato: 8, kabuli: 1, oil: 1.5 }, g: 25, also: "golgappa, puchka" },
  { id: "bhel-puri", name: "Bhel puri", unit: "plate", diet: "veg", art: "salad:#d9a34a", uses: { rice: 25, besan: 12, potato: 40, onion: 20, tomato: 20, peanut: 5, tamarind: 5, jaggery: 5, oil: 5 }, g: 190, also: "chaat" },
  { id: "dahi-vada", name: "Dahi vada", unit: "vada", diet: "veg", art: "drink:#f3ead6", uses: { urad: 20, curd: 60, sugar: 3, oil: 5 }, g: 110, also: "dahi bhalla, chaat" },
  { id: "sprouts-salad", name: "Sprouts salad", unit: "bowl", diet: "veg", art: "salad:#9aae5a", uses: { sprouts: 100, onion: 15, tomato: 20, lemon: 5 }, g: 140, also: "moong" },
  { id: "veg-sandwich", name: "Vegetable sandwich", unit: "sandwich", diet: "veg", art: "sandwich:#d9b87a", uses: { bread: 70, cucumber: 20, tomato: 20, butter: 7 }, g: 117, also: "veg, bread, toast" },
  { id: "vada-pav", name: "Vada pav", unit: "piece", diet: "veg", art: "sandwich:#e0a040", uses: { pav: 45, potato: 70, besan: 15, oil: 10 }, g: 140, also: "potato" },
  { id: "pav-bhaji", name: "Pav bhaji, with 2 pav", unit: "plate", diet: "veg", art: "sandwich:#d9612a", uses: { pav: 90, potato: 120, tomato: 80, peas: 30, onion: 40, butter: 20, oil: 5 }, g: 350 },
  { id: "momos", name: "Steamed momo, with meat", unit: "momo", diet: "nonveg", art: "idli:#f5ecd8", per100: [113, 6.9, 11.1, 4.6], fdc: 2708708, g: 25, has: ["gluten"], also: "dumpling, chicken, pork, wonton" },
  { id: "veg-momos", name: "Steamed vegetable momo", unit: "momo", diet: "veg", art: "idli:#f7f1e0", uses: { maida: 9, cabbage: 8, carrot: 5, oil: 0.7 }, g: 25, also: "veg momo, dumpling" },
  { id: "hakka-noodles", name: "Vegetable hakka noodles", unit: "bowl", diet: "veg", art: "rice:#e0b45a", uses: { pasta: 60, cabbage: 30, carrot: 20, capsicum: 20, soy: 8, oil: 10 }, g: 220, also: "chowmein, chinese" },
  { id: "gobi-manchurian", name: "Gobi manchurian", unit: "bowl", diet: "veg", art: "curry:#a5452a", uses: { cauli: 100, maida: 15, cornflour: 10, soy: 8, oil: 16 }, g: 180, also: "cauliflower, chinese" },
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
  { id: "coconut-chutney", name: "Coconut chutney", unit: "small bowl", diet: "veg", art: "drink:#f4f1e0", uses: { coconut: 20, chana: 5, curd: 10, oil: 2 }, g: 50, also: "nariyal, south indian" },
  { id: "pickle", name: "Mango pickle", unit: "tablespoon", diet: "veg", art: "curry:#c9702a", uses: { mango: 8, oil: 3 }, g: 15, also: "achar" },
  { id: "papad", name: "Roasted papad", unit: "papad", diet: "veg", art: "flat:#ecd08a", uses: { urad: 12 }, g: 11, also: "appalam" },
  // Sweets
  { id: "barfi", name: "Barfi", unit: "piece", diet: "veg", art: "balls:#f0dfae", per100: [284, 5.42, 40.4, 11.4], fdc: 2705700, g: 35, has: ["milk"], also: "burfi, mithai, sweet" },
  { id: "kheer", name: "Rice kheer", unit: "small bowl", diet: "veg", art: "drink:#faf0d6", uses: { milk: 180, rice: 12, sugar: 15, cashew: 4 }, g: 160, also: "payasam, sweet" },
  { id: "halwa", name: "Sooji halwa", unit: "small bowl", diet: "veg", art: "balls:#d99a3a", uses: { sooji: 25, ghee: 15, sugar: 25, cashew: 4 }, g: 90, also: "sheera, sweet" },
  { id: "gulab-jamun", name: "Gulab jamun", unit: "piece", diet: "veg", art: "balls:#8f4a25", uses: { milkpow: 10, maida: 3, sugar: 14, ghee: 3.5 }, g: 45, also: "mithai, sweet" },
  { id: "rasgulla", name: "Rasgulla", unit: "piece", diet: "veg", art: "balls:#fbf8f0", uses: { paneer: 15, sugar: 14 }, g: 45, also: "rosogolla, mithai, sweet" },
  { id: "rasmalai", name: "Rasmalai", unit: "piece", diet: "veg", art: "drink:#f7e6b0", uses: { paneer: 15, milk: 60, sugar: 10 }, g: 60, also: "mithai, sweet" },
  { id: "jalebi", name: "Jalebi", unit: "piece", diet: "veg", art: "balls:#ec8a2a", uses: { maida: 12, sugar: 20, oil: 6 }, g: 45, also: "mithai, sweet" },
  { id: "besan-laddu", name: "Besan laddu", unit: "laddu", diet: "veg", art: "balls:#dfa845", uses: { besan: 15, sugar: 14, ghee: 10 }, g: 38, also: "ladoo, mithai, sweet" },
  { id: "gajar-halwa", name: "Gajar halwa", unit: "small bowl", diet: "veg", art: "balls:#d9602f", uses: { carrot: 120, milk: 100, sugar: 18, ghee: 8, cashew: 4 }, g: 140, also: "carrot, sweet" },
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
  { id: "chai", name: "Chai with milk and sugar", unit: "cup", diet: "veg", art: "drink:#c98a4a", uses: { milk: 80, sugar: 8 }, g: 150, also: "tea" },
  { id: "chai-plain", name: "Chai with milk, no sugar", unit: "cup", diet: "veg", art: "drink:#c98a4a", uses: { milk: 80 }, g: 150, also: "tea" },
  { id: "coffee", name: "Milk coffee with sugar", unit: "cup", diet: "veg", art: "drink:#a5713c", uses: { milk: 120, sugar: 8 }, g: 180 },
  { id: "milk", name: "Low-fat milk", unit: "glass", diet: "veg", art: "drink:#ffffff", uses: { milk: 258 }, g: 258, also: "doodh" },
  { id: "chaas", name: "Chaas", unit: "glass", diet: "veg", art: "drink:#f7f4e6", uses: { curd: 80 }, g: 220, also: "buttermilk, dahi" },
  { id: "sweet-lassi", name: "Sweet lassi", unit: "glass", diet: "veg", art: "drink:#faf6ec", uses: { curd: 200, sugar: 16 }, g: 220, also: "dahi" },
  { id: "mango-lassi", name: "Mango lassi", unit: "glass", diet: "veg", art: "drink:#f5c04a", uses: { curd: 150, mango: 60, sugar: 12 }, g: 220, also: "dahi" },
  { id: "whey", name: "Whey shake with water", unit: "scoop", diet: "veg", art: "drink:#e8d3b0", uses: { whey: 30 }, also: "protein powder" },
  { id: "cola", name: "Cola", unit: "glass", diet: "veg", art: "drink:#4a2a1c", per100: [42, 0, 10.4, 0.25], fdc: 174852, g: 250, also: "soft drink, cold drink, coke, pepsi" },
  { id: "orange-juice", name: "Orange juice", unit: "glass", diet: "veg", art: "drink:#f5a52e", per100: [47, 0.77, 10.2, 0.34], fdc: 2709186, g: 248, also: "fruit" },
  { id: "beer", name: "Beer", unit: "glass", diet: "veg", art: "drink:#e8b03a", per100: [43, 0.46, 3.55, 0], fdc: 2710616, g: 330, has: ["gluten"], also: "alcohol" },
  ...MORE.map(fromLine),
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

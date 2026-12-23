// Every exercise the planner can use. How to do each one is in howto.ts.

export const MUSCLES = ["chest", "back", "shoulders", "biceps", "triceps", "core", "quads", "hamstrings", "glutes", "calves"] as const;
export type Muscle = (typeof MUSCLES)[number];
export const MUSCLE_NAME: Record<Muscle, string> = {
  chest: "Chest", back: "Back", shoulders: "Shoulders", biceps: "Biceps", triceps: "Triceps", core: "Core",
  quads: "Front thighs", hamstrings: "Back thighs", glutes: "Glutes", calves: "Calves",
};

export type Place = "gym" | "dumbbells" | "none";
export type Level = 1 | 2 | 3;
export type Exercise = {
  id: string; name: string; main: Muscle; also: Muscle[];
  /** What it needs. A gym has everything, and dumbbells at home can always be mixed with "none". */
  kit: Place;
  /** 1 anyone, 2 some practice, 3 strong and experienced. */
  level: Level;
  /** The kind of movement, so one workout does not repeat it. */
  move: string;
  /** Works several joints at once. These come first, with longer rests. */
  big: boolean;
  /** Repetitions, or seconds when "hold" is set. */
  reps: [number, number];
  hold?: true;
  /** Done one side at a time. */
  side?: true;
  /** Something small it needs that people may not think of. */
  needs?: string;
};

type Extra = Partial<Pick<Exercise, "hold" | "side" | "needs">>;
const make = (big: boolean) => (id: string, name: string, main: Muscle, also: Muscle[], kit: Place, level: Level, move: string, reps?: [number, number], extra: Extra = {}): Exercise =>
  ({ id, name, main, also, kit, level, move, big, reps: reps ?? (big ? [8, 12] : [10, 15]), ...extra });
const B = make(true), S = make(false);
/** Only suggested to people with no equipment. Anyone else has something better to lift. */
const BAG = { needs: "A backpack filled with books or bottles" };

export const EXERCISES: Exercise[] = [
  // Chest
  B("bench-press", "Barbell bench press", "chest", ["triceps", "shoulders"], "gym", 2, "flat press", [6, 10]),
  B("db-bench-press", "Dumbbell bench press", "chest", ["triceps", "shoulders"], "gym", 1, "flat press"),
  B("incline-db-press", "Incline dumbbell press", "chest", ["shoulders", "triceps"], "gym", 1, "incline press"),
  B("incline-bench-press", "Incline barbell press", "chest", ["shoulders", "triceps"], "gym", 2, "incline press", [6, 10]),
  B("chest-press-machine", "Chest press machine", "chest", ["triceps", "shoulders"], "gym", 1, "flat press"),
  B("chest-dip", "Chest dip", "chest", ["triceps", "shoulders"], "gym", 3, "dip", [6, 12]),
  S("cable-fly", "Cable fly", "chest", [], "gym", 1, "fly"),
  S("pec-deck", "Pec deck machine", "chest", [], "gym", 1, "fly"),
  B("db-floor-press", "Dumbbell floor press", "chest", ["triceps", "shoulders"], "dumbbells", 1, "flat press"),
  B("db-squeeze-press", "Dumbbell squeeze press", "chest", ["triceps"], "dumbbells", 1, "squeeze press", [10, 15]),
  S("db-floor-fly", "Dumbbell floor fly", "chest", [], "dumbbells", 2, "fly"),
  B("knee-push-up", "Knee push-up", "chest", ["triceps", "shoulders"], "none", 1, "flat press", [8, 15]),
  B("incline-push-up", "Incline push-up", "chest", ["triceps", "shoulders"], "none", 1, "incline press", [8, 15], { needs: "A sturdy table or counter" }),
  B("push-up", "Push-up", "chest", ["triceps", "shoulders", "core"], "none", 2, "flat press", [8, 20]),
  B("wide-push-up", "Wide push-up", "chest", ["shoulders", "triceps"], "none", 2, "wide press", [8, 15]),
  B("decline-push-up", "Decline push-up", "chest", ["shoulders", "triceps"], "none", 3, "incline press", [8, 20], { needs: "A sturdy chair or step for your feet" }),
  B("smith-bench-press", "Smith machine bench press", "chest", ["triceps", "shoulders"], "gym", 1, "flat press"),
  B("cable-chest-press", "Standing cable chest press", "chest", ["triceps", "shoulders"], "gym", 1, "flat press", [10, 15]),
  B("incline-press-machine", "Incline press machine", "chest", ["shoulders", "triceps"], "gym", 1, "incline press"),
  B("smith-incline-press", "Smith machine incline press", "chest", ["shoulders", "triceps"], "gym", 1, "incline press"),
  B("cable-incline-press", "Incline cable press", "chest", ["shoulders", "triceps"], "gym", 1, "incline press", [10, 15]),
  B("assisted-dip", "Assisted dip machine", "chest", ["triceps", "shoulders"], "gym", 1, "dip", [6, 12]),
  S("db-bench-fly", "Dumbbell bench fly", "chest", [], "gym", 1, "fly"),
  S("low-cable-fly", "Low-to-high cable fly", "chest", ["shoulders"], "gym", 1, "low fly"),
  S("incline-db-fly", "Incline dumbbell fly", "chest", ["shoulders"], "gym", 2, "low fly"),

  // Back
  B("lat-pulldown", "Lat pulldown", "back", ["biceps"], "gym", 1, "pull down"),
  B("close-pulldown", "Close-grip pulldown", "back", ["biceps"], "gym", 1, "pull down"),
  B("seated-row", "Seated cable row", "back", ["biceps"], "gym", 1, "row"),
  B("chest-supported-row", "Chest-supported row machine", "back", ["biceps"], "gym", 1, "row"),
  B("barbell-row", "Barbell row", "back", ["biceps", "hamstrings"], "gym", 2, "row", [6, 10]),
  B("assisted-pull-up", "Assisted pull-up", "back", ["biceps"], "gym", 2, "pull down", [6, 12]),
  B("pull-up", "Pull-up", "back", ["biceps"], "gym", 3, "pull down", [5, 10]),
  S("straight-arm-pulldown", "Straight-arm pulldown", "back", [], "gym", 2, "pullover"),
  B("one-arm-row", "One-arm dumbbell row", "back", ["biceps"], "dumbbells", 1, "row", [8, 12], { side: true }),
  B("two-arm-row", "Bent-over dumbbell row", "back", ["biceps", "hamstrings"], "dumbbells", 1, "wide row"),
  S("db-pullover", "Dumbbell floor pullover", "back", ["chest"], "dumbbells", 2, "pullover"),
  B("backpack-row", "Backpack row", "back", ["biceps"], "none", 1, "row", [10, 15], BAG),
  S("superman", "Superman hold", "back", ["glutes"], "none", 1, "back raise", [15, 30], { hold: true }),
  S("snow-angel", "Reverse snow angel", "back", ["shoulders"], "none", 1, "angel", [8, 15]),
  S("backpack-pullover", "Backpack floor pullover", "back", ["chest"], "none", 2, "pullover", [10, 15], BAG),
  B("pulldown-machine", "Pulldown machine", "back", ["biceps"], "gym", 1, "pull down"),
  B("one-arm-pulldown", "One-arm cable pulldown", "back", ["biceps"], "gym", 1, "pull down", [10, 15], { side: true }),
  B("one-arm-cable-row", "One-arm cable row", "back", ["biceps"], "gym", 1, "row", [10, 15], { side: true }),
  B("incline-db-row", "Chest-supported dumbbell row", "back", ["biceps"], "gym", 1, "row"),
  B("t-bar-row", "T-bar row", "back", ["biceps", "hamstrings"], "gym", 2, "row"),
  B("wide-cable-row", "Wide-grip cable row", "back", ["biceps", "shoulders"], "gym", 1, "wide row"),
  B("high-row-machine", "High row machine", "back", ["biceps"], "gym", 1, "wide row"),
  S("pullover-machine", "Pullover machine", "back", [], "gym", 1, "pullover"),
  S("back-extension", "Back extension bench", "back", ["glutes", "hamstrings"], "gym", 1, "back raise"),

  // Shoulders
  B("overhead-press", "Barbell overhead press", "shoulders", ["triceps", "core"], "gym", 2, "overhead press", [6, 10]),
  B("shoulder-press-machine", "Shoulder press machine", "shoulders", ["triceps"], "gym", 1, "overhead press"),
  S("face-pull", "Face pull", "shoulders", ["back"], "gym", 1, "rear raise", [12, 15]),
  S("reverse-pec-deck", "Reverse pec deck", "shoulders", ["back"], "gym", 1, "rear raise", [12, 15]),
  S("cable-lateral-raise", "Cable lateral raise", "shoulders", [], "gym", 1, "side raise", [10, 15], { side: true }),
  B("db-shoulder-press", "Dumbbell shoulder press", "shoulders", ["triceps"], "dumbbells", 1, "overhead press"),
  B("arnold-press", "Arnold press", "shoulders", ["triceps"], "dumbbells", 2, "overhead press"),
  S("lateral-raise", "Dumbbell lateral raise", "shoulders", [], "dumbbells", 1, "side raise", [12, 15]),
  S("rear-delt-fly", "Bent-over rear delt fly", "shoulders", ["back"], "dumbbells", 1, "rear raise", [12, 15]),
  B("backpack-press", "Backpack overhead press", "shoulders", ["triceps"], "none", 1, "overhead press", [10, 15], BAG),
  B("pike-push-up", "Pike push-up", "shoulders", ["triceps"], "none", 2, "pike press", [6, 12]),
  S("prone-y-raise", "Lying Y raise", "shoulders", ["back"], "none", 1, "rear raise", [10, 15]),
  S("arm-circles", "Slow arm circles", "shoulders", [], "none", 1, "side raise", [20, 40], { hold: true }),
  B("smith-shoulder-press", "Smith machine shoulder press", "shoulders", ["triceps"], "gym", 1, "overhead press"),
  B("cable-shoulder-press", "Cable shoulder press", "shoulders", ["triceps"], "gym", 1, "overhead press", [10, 15]),
  S("lateral-raise-machine", "Lateral raise machine", "shoulders", [], "gym", 1, "side raise", [12, 15]),
  S("cable-rear-fly", "Cable rear delt fly", "shoulders", ["back"], "gym", 1, "rear raise", [12, 15]),

  // Biceps
  S("barbell-curl", "Barbell curl", "biceps", [], "gym", 1, "curl", [8, 12]),
  S("cable-curl", "Cable curl", "biceps", [], "gym", 1, "curl"),
  S("preacher-curl", "Preacher curl", "biceps", [], "gym", 2, "strict curl", [8, 12]),
  S("incline-curl", "Incline dumbbell curl", "biceps", [], "gym", 2, "stretch curl"),
  S("db-curl", "Dumbbell curl", "biceps", [], "dumbbells", 1, "curl"),
  S("hammer-curl", "Hammer curl", "biceps", [], "dumbbells", 1, "hammer curl"),
  S("concentration-curl", "Concentration curl", "biceps", [], "dumbbells", 1, "strict curl", [10, 15], { side: true }),
  S("backpack-curl", "Backpack curl", "biceps", [], "none", 1, "curl", [10, 15], BAG),
  S("towel-curl", "Towel curl against your leg", "biceps", [], "none", 1, "hammer curl", [8, 12], { side: true, needs: "A long towel" }),
  S("curl-machine", "Biceps curl machine", "biceps", [], "gym", 1, "curl"),
  S("ez-curl", "EZ-bar curl", "biceps", [], "gym", 1, "curl", [8, 12]),
  S("rope-hammer-curl", "Rope hammer curl", "biceps", [], "gym", 1, "hammer curl"),
  S("preacher-machine", "Preacher curl machine", "biceps", [], "gym", 1, "strict curl"),
  S("cable-preacher-curl", "Cable preacher curl", "biceps", [], "gym", 1, "strict curl"),
  S("behind-cable-curl", "Behind-the-back cable curl", "biceps", [], "gym", 1, "stretch curl", [10, 15], { side: true }),

  // Triceps
  S("pushdown", "Triceps pushdown", "triceps", [], "gym", 1, "pushdown"),
  S("cable-overhead-extension", "Overhead cable extension", "triceps", [], "gym", 1, "overhead extension"),
  B("close-grip-bench", "Close-grip bench press", "triceps", ["chest", "shoulders"], "gym", 2, "close press", [6, 10]),
  S("db-overhead-extension", "Overhead dumbbell extension", "triceps", [], "dumbbells", 1, "overhead extension"),
  S("db-kickback", "Dumbbell kickback", "triceps", [], "dumbbells", 1, "pushdown", [12, 15]),
  S("db-floor-extension", "Lying dumbbell extension", "triceps", [], "dumbbells", 2, "lying extension"),
  B("close-incline-push-up", "Close-hand incline push-up", "triceps", ["chest", "shoulders"], "none", 1, "close press", [8, 15], { needs: "A sturdy table or counter" }),
  S("backpack-extension", "Overhead backpack extension", "triceps", [], "none", 1, "overhead extension", [10, 15], BAG),
  B("diamond-push-up", "Diamond push-up", "triceps", ["chest", "shoulders"], "none", 3, "close press", [6, 15]),
  S("triceps-machine", "Triceps press-down machine", "triceps", [], "gym", 1, "pushdown"),
  S("cable-kickback", "Cable triceps kickback", "triceps", [], "gym", 1, "pushdown", [12, 15], { side: true }),
  S("overhead-triceps-machine", "Triceps extension machine", "triceps", [], "gym", 1, "overhead extension"),
  S("skull-crusher", "Lying barbell extension", "triceps", [], "gym", 2, "lying extension", [8, 12]),
  S("lying-cable-extension", "Lying cable extension", "triceps", [], "gym", 1, "lying extension"),
  B("smith-close-grip", "Smith machine close-grip press", "triceps", ["chest", "shoulders"], "gym", 1, "close press"),
  B("db-close-press", "Close-grip dumbbell floor press", "triceps", ["chest", "shoulders"], "dumbbells", 1, "close press"),

  // Core
  S("plank", "Plank", "core", [], "none", 1, "plank", [20, 45], { hold: true }),
  S("side-plank", "Side plank", "core", [], "none", 1, "side", [15, 30], { hold: true, side: true }),
  S("dead-bug", "Dead bug", "core", [], "none", 1, "opposite reach", [6, 12], { side: true }),
  S("bird-dog", "Bird dog", "core", ["back", "glutes"], "none", 1, "opposite reach", [6, 12], { side: true }),
  S("crunch", "Crunch", "core", [], "none", 1, "curl up", [12, 20]),
  S("reverse-crunch", "Reverse crunch", "core", [], "none", 1, "leg raise", [10, 15]),
  S("lying-leg-raise", "Lying leg raise", "core", [], "none", 2, "leg raise", [8, 15]),
  S("mountain-climber", "Mountain climber", "core", [], "none", 1, "climber", [20, 40], { hold: true }),
  S("db-russian-twist", "Dumbbell Russian twist", "core", [], "dumbbells", 2, "twist", [8, 15], { side: true }),
  S("cable-crunch", "Cable crunch", "core", [], "gym", 1, "curl up", [10, 15]),
  S("pallof-press", "Pallof press", "core", [], "gym", 1, "twist", [8, 12], { side: true }),
  S("hanging-knee-raise", "Hanging knee raise", "core", [], "gym", 2, "leg raise", [8, 15]),
  S("ab-wheel", "Ab wheel rollout", "core", ["back"], "gym", 3, "plank", [6, 12]),
  S("crunch-machine", "Ab crunch machine", "core", [], "gym", 1, "curl up", [10, 15]),
  S("cable-woodchop", "Cable woodchop", "core", [], "gym", 1, "twist", [8, 15], { side: true }),
  S("rotation-machine", "Seated rotation machine", "core", [], "gym", 1, "twist", [10, 15], { side: true }),
  S("knee-raise-chair", "Knee raise on a captain’s chair", "core", [], "gym", 1, "leg raise", [8, 15]),
  S("cable-side-bend", "Cable side bend", "core", [], "gym", 1, "side", [10, 15], { side: true }),
  S("db-side-bend", "Dumbbell side bend", "core", [], "dumbbells", 1, "side", [10, 15], { side: true }),

  // Front thighs
  B("back-squat", "Barbell back squat", "quads", ["glutes", "core"], "gym", 2, "squat", [6, 10]),
  B("front-squat", "Barbell front squat", "quads", ["glutes", "core"], "gym", 3, "squat", [6, 10]),
  B("leg-press", "Leg press", "quads", ["glutes"], "gym", 1, "leg press", [10, 15]),
  B("hack-squat", "Hack squat machine", "quads", ["glutes"], "gym", 2, "leg press"),
  S("leg-extension", "Leg extension", "quads", [], "gym", 1, "leg extension"),
  B("goblet-squat", "Goblet squat", "quads", ["glutes", "core"], "dumbbells", 1, "squat"),
  B("db-lunge", "Dumbbell walking lunge", "quads", ["glutes", "hamstrings"], "dumbbells", 2, "lunge", [8, 12], { side: true }),
  B("bulgarian-split-squat", "Bulgarian split squat", "quads", ["glutes"], "dumbbells", 2, "split squat", [8, 12], { side: true, needs: "A bench or sturdy chair" }),
  B("db-split-squat", "Dumbbell split squat", "quads", ["glutes"], "dumbbells", 1, "split squat", [8, 12], { side: true }),
  B("bodyweight-squat", "Bodyweight squat", "quads", ["glutes"], "none", 1, "squat", [12, 20]),
  B("backpack-squat", "Backpack squat", "quads", ["glutes", "core"], "none", 2, "squat", [10, 20], BAG),
  B("reverse-lunge", "Reverse lunge", "quads", ["glutes", "hamstrings"], "none", 1, "lunge", [8, 15], { side: true }),
  B("step-up", "Step-up", "quads", ["glutes"], "none", 1, "step", [8, 15], { side: true, needs: "A sturdy step or low bench" }),
  S("wall-sit", "Wall sit", "quads", [], "none", 1, "leg extension", [20, 45], { hold: true }),
  B("single-leg-box-squat", "Single-leg squat to a chair", "quads", ["glutes", "core"], "none", 3, "split squat", [5, 10], { side: true, needs: "A sturdy chair" }),
  B("smith-squat", "Smith machine squat", "quads", ["glutes"], "gym", 1, "squat"),
  B("cable-squat", "Cable goblet squat", "quads", ["glutes", "core"], "gym", 1, "squat", [10, 15]),
  B("db-squat", "Dumbbell squat", "quads", ["glutes"], "dumbbells", 1, "squat", [10, 15]),
  B("single-leg-press", "Single-leg press", "quads", ["glutes"], "gym", 1, "leg press", [10, 15], { side: true }),
  S("cable-leg-extension", "Cable leg extension", "quads", [], "gym", 1, "leg extension", [10, 15], { side: true }),
  B("barbell-lunge", "Barbell reverse lunge", "quads", ["glutes", "hamstrings"], "gym", 2, "lunge", [8, 12], { side: true }),
  B("smith-lunge", "Smith machine reverse lunge", "quads", ["glutes", "hamstrings"], "gym", 1, "lunge", [8, 12], { side: true }),
  B("cable-lunge", "Cable reverse lunge", "quads", ["glutes", "hamstrings"], "gym", 1, "lunge", [8, 12], { side: true }),
  B("smith-split-squat", "Smith machine split squat", "quads", ["glutes"], "gym", 1, "split squat", [8, 12], { side: true }),
  B("db-step-up", "Dumbbell step-up", "quads", ["glutes"], "dumbbells", 1, "step", [8, 12], { side: true, needs: "A sturdy step or low bench" }),

  // Back thighs
  B("romanian-deadlift", "Barbell Romanian deadlift", "hamstrings", ["glutes", "back"], "gym", 2, "hinge", [6, 10]),
  B("deadlift", "Barbell deadlift", "hamstrings", ["glutes", "back", "quads"], "gym", 3, "hinge", [4, 8]),
  S("seated-leg-curl", "Seated leg curl", "hamstrings", [], "gym", 1, "leg curl"),
  S("lying-leg-curl", "Lying leg curl", "hamstrings", [], "gym", 1, "leg curl"),
  B("db-romanian-deadlift", "Dumbbell Romanian deadlift", "hamstrings", ["glutes", "back"], "dumbbells", 1, "hinge"),
  B("db-single-leg-deadlift", "Single-leg dumbbell deadlift", "hamstrings", ["glutes"], "dumbbells", 2, "single hinge", [8, 12], { side: true }),
  B("backpack-deadlift", "Backpack Romanian deadlift", "hamstrings", ["glutes", "back"], "none", 1, "hinge", [10, 15], BAG),
  S("bridge-walkout", "Glute bridge walkout", "hamstrings", ["glutes"], "none", 1, "leg curl", [6, 12]),
  S("sliding-leg-curl", "Sliding leg curl", "hamstrings", ["glutes"], "none", 2, "leg curl", [6, 12], { needs: "A towel on a smooth floor" }),
  B("smith-romanian-deadlift", "Smith machine Romanian deadlift", "hamstrings", ["glutes", "back"], "gym", 1, "hinge"),
  B("cable-romanian-deadlift", "Cable Romanian deadlift", "hamstrings", ["glutes", "back"], "gym", 1, "hinge", [10, 15]),
  S("cable-leg-curl", "Standing cable leg curl", "hamstrings", [], "gym", 1, "leg curl", [10, 15], { side: true }),
  S("db-leg-curl", "Lying dumbbell leg curl", "hamstrings", [], "dumbbells", 2, "leg curl"),
  B("cable-single-leg-deadlift", "Single-leg cable deadlift", "hamstrings", ["glutes"], "gym", 2, "single hinge", [8, 12], { side: true }),

  // Glutes
  B("hip-thrust", "Barbell hip thrust", "glutes", ["hamstrings"], "gym", 2, "thrust"),
  S("cable-pull-through", "Cable pull-through", "glutes", ["hamstrings"], "gym", 1, "thrust"),
  S("hip-abduction", "Hip abduction machine", "glutes", [], "gym", 1, "abduction", [12, 20]),
  B("db-glute-bridge", "Dumbbell glute bridge", "glutes", ["hamstrings"], "dumbbells", 1, "thrust", [10, 15]),
  B("db-sumo-squat", "Dumbbell sumo squat", "glutes", ["quads"], "dumbbells", 1, "sumo", [10, 15]),
  S("glute-bridge", "Glute bridge", "glutes", ["hamstrings"], "none", 1, "thrust", [12, 20]),
  S("single-leg-glute-bridge", "Single-leg glute bridge", "glutes", ["hamstrings"], "none", 2, "thrust", [8, 15], { side: true }),
  S("side-leg-raise", "Lying side leg raise", "glutes", [], "none", 1, "abduction", [12, 20], { side: true }),
  S("donkey-kick", "Donkey kick", "glutes", [], "none", 1, "kick", [12, 20], { side: true }),
  B("hip-thrust-machine", "Hip thrust machine", "glutes", ["hamstrings"], "gym", 1, "thrust"),
  S("cable-abduction", "Cable hip abduction", "glutes", [], "gym", 1, "abduction", [12, 20], { side: true }),
  S("cable-glute-kickback", "Cable glute kickback", "glutes", [], "gym", 1, "kick", [10, 15], { side: true }),
  S("kickback-machine", "Glute kickback machine", "glutes", [], "gym", 1, "kick", [10, 15], { side: true }),
  B("cable-sumo-squat", "Cable sumo squat", "glutes", ["quads"], "gym", 1, "sumo", [10, 15]),

  // Calves
  S("standing-calf-machine", "Standing calf raise machine", "calves", [], "gym", 1, "straight calf"),
  S("seated-calf-machine", "Seated calf raise machine", "calves", [], "gym", 1, "bent calf"),
  S("db-calf-raise", "Dumbbell calf raise", "calves", [], "dumbbells", 1, "straight calf", [12, 20]),
  S("calf-raise", "Calf raise on a step", "calves", [], "none", 1, "straight calf", [12, 20], { needs: "A step you can hold on to" }),
  S("bent-calf-raise", "Bent-knee calf raise", "calves", [], "none", 1, "bent calf", [12, 20]),
  S("single-leg-calf-raise", "Single-leg calf raise", "calves", [], "none", 2, "straight calf", [8, 15], { side: true }),
  S("leg-press-calf-raise", "Calf raise on the leg press", "calves", [], "gym", 1, "straight calf"),
  S("smith-calf-raise", "Smith machine calf raise", "calves", [], "gym", 1, "straight calf"),
  S("cable-calf-raise", "Cable calf raise", "calves", [], "gym", 1, "straight calf", [12, 20]),
  S("db-seated-calf-raise", "Seated dumbbell calf raise", "calves", [], "dumbbells", 1, "bent calf", [12, 20]),
];

export const LEVEL_NAME: Record<Level, string> = { 1: "Good for beginners", 2: "Needs some practice", 3: "For strong, experienced people" };

/** What someone holds or sits in. The same movement can often be done with several of these. */
export const TOOLS = ["machine", "cable", "dumbbell", "barbell", "body"] as const;
export type Tool = (typeof TOOLS)[number];
export const TOOL_NAME: Record<Tool, string> = { machine: "Machine", cable: "Cable", dumbbell: "Dumbbells", barbell: "Barbell", body: "Body weight" };
// Exercises whose names do not say it.
const CABLE = new Set(["lat-pulldown", "close-pulldown", "one-arm-pulldown", "straight-arm-pulldown", "face-pull", "rope-hammer-curl", "pushdown", "pallof-press"]);
const BARBELL = new Set(["t-bar-row", "ez-curl", "preacher-curl", "close-grip-bench"]);
const BODY = new Set(["chest-dip", "pull-up", "back-extension", "hanging-knee-raise", "knee-raise-chair", "ab-wheel"]);
export function toolOf({ id, name, kit }: Exercise): Tool {
  if (kit !== "gym") return kit === "none" ? "body" : "dumbbell";
  if (CABLE.has(id) || /cable/i.test(name)) return "cable";
  if (BARBELL.has(id) || /barbell/i.test(name)) return "barbell";
  if (BODY.has(id)) return "body";
  return /dumbbell/i.test(name) ? "dumbbell" : "machine";
}

/** Every target stays between 6 and 15 reps. Holds are in seconds. */
export const REPS = [6, 15] as const;
for (const e of EXERCISES) if (!e.hold) e.reps = [Math.max(REPS[0], e.reps[0]), Math.min(REPS[1], e.reps[1])];

const byId = new Map(EXERCISES.map((e) => [e.id, e]));
export const getExercise = (id: string) => byId.get(id);
const RANK: Record<Place, number> = { none: 0, dumbbells: 1, gym: 2 };
/** What someone can do with the equipment they have and the experience they have. */
export const canDo = (e: Exercise, place: Place, level: Level) => RANK[e.kit] <= RANK[place] && e.level <= level && (place === "none" || e.needs !== BAG.needs);

import { MUSCLE_NAME, type Muscle } from "@/lib/exercises";

// Drawn as the right half of a body, then mirrored. "" is a part no exercise here is listed under.
type Part = [Muscle | "", string];
const OUTLINE = "M100 50H109C109 62 113 68 125 72C142 75 152 83 154 99C156 113 160 126 162 141C165 157 170 172 172 189L174 204C177 213 176 224 171 227C166 229 162 223 161 214L158 202C152 185 146 167 143 149C141 139 140 129 138 120C137 134 134 147 133 160C132 172 134 182 137 194C142 214 143 237 139 262C137 276 136 288 137 300C140 318 138 338 132 358C129 372 128 384 129 394C134 402 136 409 131 412H112C110 404 111 394 111 384C110 366 107 350 107 334C107 320 109 308 108 294C107 272 104 250 102 230L100 224Z";
const FOREARM = "M148 153C154 150 160 153 162 160C166 173 168 186 170 199L162 201C156 186 150 171 148 153Z";
const FRONT: Part[] = [
  ["", "M100 55H106C107 66 112 72 123 76C116 80 108 82 100 84Z"],
  ["shoulders", "M130 77C144 78 152 87 153 101C154 109 153 114 151 118C146 110 141 104 138 97C137 89 134 82 130 77Z"],
  ["chest", "M101.500 88C110 82 124 80 131 84C136 90 137 99 135 107C130 116 118 120 109 117C105 116 102 114 101.500 111Z"],
  ["biceps", "M140 107C147 114 153 125 155 137C156 145 153 150 150 149C145 143 141 130 139 118Z"],
  ["", FOREARM],
  ["core", "M101.500 118C106 121 111 122 116 121V135H101.500ZM101.500 138H116V153H101.500ZM101.500 156H116V172H101.500ZM101.500 175H116C115 192 109 206 101.500 215Z"],
  ["core", "M119 121C126 119 132 116 135 112C135 128 131 144 130 158C129 169 131 177 132 184C127 187 122 190 119 194Z"],
  ["quads", "M134 196C140 215 140 239 136 263C134 275 131 283 126 287C121 279 120 262 120 245C121 226 126 208 134 196Z"],
  ["quads", "M117 210C119 226 118 250 118 266C118 279 116 288 111 291C107 276 105 254 104 233C107 223 112 215 117 210Z"],
  ["calves", "M132 303C138 319 136 340 129 358C125 346 126 321 132 303ZM111 304C108 318 109 337 114 352C117 337 116 319 111 304Z"],
];
const BACK: Part[] = [
  ["back", "M101.500 54H106C107 66 113 72 125 76C117 84 108 100 101.500 120Z"],
  ["shoulders", "M130 77C144 78 152 87 153 101C154 109 153 113 151 117C144 107 135 98 124 91C127 87 129 82 130 77Z"],
  ["back", "M106 119C111 106 116 99 122 94C131 99 137 104 139 111C138 126 135 143 130 157C120 150 110 138 106 119Z"],
  ["back", "M101.500 127C106 143 115 154 128 162C126 171 112 178 101.500 180Z"],
  ["triceps", "M142 109C149 116 155 128 156 140C156 148 151 151 148 147C142 135 139 122 142 109Z"],
  ["", FOREARM],
  ["glutes", "M101.500 187C112 180 127 180 134 189C141 204 139 218 131 224C120 230 107 227 101.500 219Z"],
  ["hamstrings", "M137 226C140 245 138 265 133 285C126 287 122 280 121.500 268C122 253 124 240 126 230Z"],
  ["hamstrings", "M121 232C121 250 120 268 117 287C111 285 108 268 106 252C105 243 104 235 104 228C110 231 115 232 121 232Z"],
  ["calves", "M135 300C139 316 137 334 130 351C124 344 122 324 124.500 306C127 299 132 296 135 300Z"],
  ["calves", "M121.500 304C122 322 121 338 117 351C110 340 107 322 109 306C112 298 118 298 121.500 304Z"],
];
/** Shown from one side only. The rest are on the front, or on both. */
const BEHIND = new Set<Muscle>(["back", "triceps", "glutes", "hamstrings", "calves"]);

const LEGS = new Set<Muscle>(["quads", "hamstrings", "glutes", "calves"]);

function Body({ parts, main, also, view = "22 6 156 410" }: { parts: Part[]; main: Muscle; also: Muscle[]; view?: string }) {
  const half = <><path className="body-base" d={OUTLINE} />{parts.map(([m, d], i) => <path key={i} d={d} className={m === main ? "is-main" : m && also.includes(m) ? "is-also" : undefined} />)}</>;
  return <svg viewBox={view} aria-hidden="true"><ellipse className="body-base" cx="100" cy="32" rx="16" ry="21" />{half}<g transform="translate(200) scale(-1 1)">{half}</g></svg>;
}

/** The muscles an exercise works, seen from the front and the back. */
export function BodyMap({ main, also }: { main: Muscle; also: Muscle[] }) {
  const names = new Intl.ListFormat("en-GB").format(also.map((m) => MUSCLE_NAME[m].toLowerCase()));
  return (
    <figure className="body-map">
      <div><Body parts={FRONT} main={main} also={also} /><Body parts={BACK} main={main} also={also} /></div>
      <figcaption><p><i className="is-main" /><span><small>Main muscle</small>{MUSCLE_NAME[main]}</span></p>{also.length > 0 && <p><i className="is-also" /><span><small>Also works</small>{names[0].toUpperCase() + names.slice(1)}</span></p>}</figcaption>
    </figure>
  );
}

/** A small one for a single muscle, from the side where it shows best. */
export const MuscleArt = ({ muscle }: { muscle: Muscle }) => <span className="muscle-art"><Body parts={BEHIND.has(muscle) ? BACK : FRONT} main={muscle} also={[]} view={LEGS.has(muscle) ? "50 172 100 196" : "42 50 116 172"} /></span>;

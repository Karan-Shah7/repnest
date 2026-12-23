/** A small drawn plate for each dish. "kind:colour" picks the shape and the main colour. */
const spots = (n: number, radius: number, seed: number) => Array.from({ length: n }, (_, i) => {
  const a = i * 2.4 + seed, r = radius * Math.sqrt((i + 0.6) / n);
  return { x: +(50 + r * Math.cos(a)).toFixed(1), y: +(50 + r * Math.sin(a)).toFixed(1), turn: Math.round(a * 57) % 180 };
});
const Herbs = ({ seed = 1, n = 6 }) => <>{spots(n, 30, seed).map((p, i) => <ellipse key={i} cx={p.x} cy={p.y} rx="2.6" ry="1.4" fill="#4f9a3f" transform={`rotate(${p.turn} ${p.x} ${p.y})`} />)}</>;

function Food({ kind, color }: { kind: string; color: string }) {
  switch (kind) {
    case "curry": return <><circle cx="50" cy="50" r="42" fill={color} /><path d="M24 44a28 28 0 0 1 40-19M76 58a28 28 0 0 1-38 18" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="5" strokeLinecap="round" /><Herbs n={8} /></>;
    case "split": return <><circle cx="50" cy="50" r="42" fill={color} /><path d="M50 8a42 42 0 0 0 0 84q12-22 0-42t0-42Z" fill="#faf6ec" />{spots(7, 14, 2).map((p, i) => <ellipse key={i} cx={p.x + 22} cy={p.y} rx="4.6" ry="3" fill="#000" fillOpacity=".28" transform={`rotate(${p.turn} ${p.x + 22} ${p.y})`} />)}</>;
    case "rice": return <><circle cx="50" cy="50" r="42" fill="#2d2f34" /><circle cx="50" cy="50" r="35" fill={color} />{spots(22, 32, 0).map((p, i) => <ellipse key={i} cx={p.x} cy={p.y} rx="3.4" ry="1.2" fill="#fff" fillOpacity=".55" transform={`rotate(${p.turn} ${p.x} ${p.y})`} />)}<Herbs /></>;
    case "flat": return <><circle cx="50" cy="50" r="42" fill="#2d2f34" /><circle cx="52" cy="52" r="33" fill="#000" fillOpacity=".3" /><circle cx="50" cy="49" r="33" fill={color} />{spots(9, 27, 3).map((p, i) => <circle key={i} cx={p.x} cy={p.y - 1} r={2 + (i % 3)} fill="#7a3d10" fillOpacity=".38" />)}</>;
    case "idli": return <><circle cx="50" cy="50" r="42" fill="#2d2f34" />{[[37, 36], [64, 40], [49, 64]].map(([x, y]) => <g key={x}><circle cx={x} cy={y + 1.5} r="15" fill="#000" fillOpacity=".35" /><circle cx={x} cy={y} r="15" fill={color} /><circle cx={x - 3} cy={y - 3} r="8" fill="#fff" fillOpacity=".35" /></g>)}</>;
    case "drink": return <><circle cx="50" cy="50" r="42" fill={color} /><path d="M50 26a24 24 0 1 1-22 34M50 39a11 11 0 1 1-10 15" fill="none" stroke="#000" strokeOpacity=".13" strokeWidth="4.5" strokeLinecap="round" /></>;
    case "balls": return <><circle cx="50" cy="50" r="42" fill="#2d2f34" />{[[50, 31], [32, 57], [67, 58]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="15" fill={color} /><circle cx={x - 4} cy={y - 5} r="4.5" fill="#fff" fillOpacity=".28" /></g>)}</>;
    case "sandwich": return <><circle cx="50" cy="50" r="42" fill="#2d2f34" /><rect x="25" y="25" width="50" height="50" rx="9" fill="#a8682c" /><rect x="29" y="29" width="42" height="42" rx="6" fill={color} /><path d="M29 71 71 29" stroke="#2d2f34" strokeWidth="4" /><Herbs n={5} seed={4} /></>;
    case "roll": return <><circle cx="50" cy="50" r="42" fill="#2d2f34" /><g transform="rotate(-28 50 50)"><rect x="19" y="32" width="62" height="16" rx="8" fill="#e2b878" /><rect x="19" y="53" width="62" height="16" rx="8" fill="#e2b878" /><rect x="63" y="35" width="15" height="10" rx="5" fill={color} /><rect x="63" y="56" width="15" height="10" rx="5" fill={color} /></g></>;
    case "salad": return <><circle cx="50" cy="50" r="42" fill="#33502b" />{spots(16, 34, 1).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={i % 3 ? 5.4 : 6.6} fill={i % 3 === 0 ? "#dd4a36" : i % 3 === 1 ? color : "#cfe3a0"} />)}</>;
    case "banana": return <><circle cx="50" cy="50" r="42" fill="#2d2f34" /><path d="M27 36c3 26 22 38 47 32 3-1 3-5 0-6-19 1-33-9-39-28-2-5-8-3-8 2Z" fill={color} /></>;
    case "egg": return <><circle cx="50" cy="50" r="42" fill="#2d2f34" />{[[36, 43], [63, 57]].map(([x, y]) => <g key={x}><ellipse cx={x} cy={y} rx="16" ry="19" fill="#fff" /><circle cx={x} cy={y + 2} r="8.500" fill="#f3b52e" /></g>)}</>;
    default: return <><circle cx="50" cy="50" r="42" fill="#2d2f34" />{spots(10, 31, 1).map((p, i) => <rect key={i} x={p.x - 6.5} y={p.y - 6.5} width="13" height="13" rx="3" fill={color} stroke="#000" strokeOpacity=".22" transform={`rotate(${p.turn} ${p.x} ${p.y})`} />)}<Herbs /></>;
  }
}

export function DishArt({ art, size = 74 }: { art: string; size?: number }) {
  const [kind, color] = art.split(":");
  return (
    <svg className="dish-art" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="49" fill="#d6d8dc" /><circle cx="50" cy="50" r="44" fill="#a9adb5" />
      <Food kind={kind} color={color} />
    </svg>
  );
}

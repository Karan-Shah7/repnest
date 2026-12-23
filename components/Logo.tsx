import { SITE } from "@/lib/site";

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path d="M83.884 23.527A43 43 0 1 1 16.116 23.527" fill="none" stroke="var(--coral)" strokeWidth="10" strokeLinecap="round" />
      <circle cx="50" cy="46" r="29" fill="#fff" />
      <g fill="none" stroke="#000" strokeWidth="6.5" strokeLinecap="round">
        {[0, 120, 240].map((turn) => (
          <path key={turn} d="M41.6 29.52A18.5 18.5 0 0 1 58.4 29.52" transform={`rotate(${turn} 50 46)`} />
        ))}
      </g>
      <circle cx="50" cy="46" r="5.5" />
    </svg>
  );
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="logo" style={{ fontSize: size * 0.69 }}>
      <LogoMark size={size} />
      {SITE.name}
    </span>
  );
}

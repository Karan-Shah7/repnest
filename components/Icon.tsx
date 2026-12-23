const PATHS = {
  today: "M20.500 12a8.500 8.500 0 1 1-17 0 8.500 8.500 0 0 1 17 0ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  diet: "M4 11h16a8 8 0 0 1-16 0ZM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4",
  workout: "M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12",
  account: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4.500 20.500a7.500 7.500 0 0 1 15 0",
  video: "M4 6h16v12H4ZM10.500 9.500v5l4-2.500Z",
  camera: "M4 8h3.500l1.500-2.500h6L16.500 8H20v11H4ZM15.300 13a3.300 3.300 0 1 1-6.600 0 3.300 3.300 0 0 1 6.600 0Z",
  swap: "M4 9h15l-4-4M20 15H5l4 4",
  play: "M8 5.500v13l10.500-6.500Z",
  check: "M5 12.500l4.500 4.500L19 7.500",
  back: "M15 5l-7 7 7 7",
  book: "M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4ZM9 9h6M9 13h6",
  search: "M17 10.500a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0ZM15.500 15.500 20 20",
  close: "M6 6l12 12M18 6 6 18",
  minus: "M6 12h12",
  plus: "M6 12h12M12 6v12",
  share: "M12 15V3.500M8 7l4-4 4 4M8 10.500H5.500V20.500h13V10.500H16",
  lines: "M4 7h16M4 12h16M4 17h10",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  dotsUp: "M12 5v.01M12 12v.01M12 19v.01",
  phone: "M7 3h10v18H7ZM11 17.800h2",
  chart: "M4 20h16M7 16v-4M12 16V6M17 16V9",
  bin: "M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500",
  edit: "M4 20l1-4L16 5l3 3L8 19Z",
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24, stroke = 2 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

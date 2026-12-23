// Adding the site to a phone's home screen. Some browsers offer an install window, the others need steps.

export type Device = "iphone" | "android" | "other";
type Look = { agent: string; touch: number };

/** Newer iPads say they are a Mac, but a Mac has no touch screen. */
export function deviceOf({ agent, touch }: Look): Device {
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touch > 1)) return "iphone";
  return /Android/.test(agent) ? "android" : "other";
}

/** Pages opened inside these apps cannot be added to the home screen. */
export const insideApp = (agent: string) => /Instagram|FBAN|FBAV|FB_IAB|Snapchat|LinkedInApp|musical_ly|BytedanceWebview/.test(agent);

type Offer = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
export type InstallState = { device: Device; inside: boolean; offer: boolean; installed: boolean; opened: boolean };

const SERVER: InstallState = { device: "other", inside: false, offer: false, installed: false, opened: false };
const tellers = new Set<() => void>();
let offer: Offer | null = null, state: InstallState | null = null;

const inApp = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const update = (part: Partial<InstallState>) => { state = { ...installState(), ...part }; tellers.forEach((tell) => tell()); };

export function installState(): InstallState {
  return state ??= { device: deviceOf({ agent: navigator.userAgent, touch: navigator.maxTouchPoints }), inside: insideApp(navigator.userAgent), offer: !!offer, installed: false, opened: inApp() };
}
export const serverInstallState = () => SERVER;
export const listenInstall = (tell: () => void) => { tellers.add(tell); return () => { tellers.delete(tell); }; };

/** Opens the browser's own install window. It can only be used once per offer. */
export async function install() {
  const now = offer;
  if (!now) return;
  offer = null;
  await now.prompt();
  const { outcome } = await now.userChoice;
  update({ offer: false, installed: outcome === "accepted" });
}

// The offer can come before any page has drawn, so this listens as soon as the file loads.
if (typeof window !== "undefined") {
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e as Offer; update({ offer: true }); });
  addEventListener("appinstalled", () => { offer = null; update({ offer: false, installed: true }); });
}

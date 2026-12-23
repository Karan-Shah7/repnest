"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "./Icon";

// Kept in this browser only. It just remembers not to show the card again.
const KEY = "repnest.guide", SEEN = "repnest:guide";
const listen = (tell: () => void) => { addEventListener(SEEN, tell); return () => removeEventListener(SEEN, tell); };
const seen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(KEY, "1"); } catch { /* The card is hidden when storage is blocked. */ } dispatchEvent(new Event(SEEN)); };

export const GuideLink = () => <Link className="btn btn-line btn-wide guide-link" href="/guide"><Icon name="book" size={20} />How to use RepNest</Link>;

/** Opening the guide also closes the card on the diet plan. */
export function SeenGuide() {
  useEffect(markSeen, []);
  return null;
}

/** Points new people to the guide until they open it or close this. */
export function GuideCard() {
  if (useSyncExternalStore(listen, seen, () => true)) return null;
  return (
    <aside className="guide-card" aria-label="Guide">
      <Link href="/guide"><Icon name="book" size={26} /><span><strong>New here?</strong>See how RepNest works</span></Link>
      <button type="button" aria-label="Close" onClick={markSeen}><Icon name="close" size={20} /></button>
    </aside>
  );
}

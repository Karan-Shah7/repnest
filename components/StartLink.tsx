"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { loadAnswers, toProfile } from "@/lib/profile";
import { CHANGED, DEMO_CHANGED } from "@/lib/store";
import { useSession } from "./Session";

const listen = (tell: () => void) => { addEventListener(CHANGED, tell); addEventListener(DEMO_CHANGED, tell); return () => { removeEventListener(CHANGED, tell); removeEventListener(DEMO_CHANGED, tell); }; };
const answered = () => !!toProfile(loadAnswers());

/** New people make an account or log in first, then get the questions. Someone who has answered them goes straight to what they made. */
export function StartLink({ className, text, done = "Go to my plan", to = "/plan" }: { className: string; text: string; done?: string; to?: string }) {
  const { status } = useSession(); // Looks again when the account brings answers to this browser.
  const has = useSyncExternalStore(listen, answered, () => false);
  return <Link className={className} href={has ? to : status === "out" ? "/login?new=1" : "/start"}>{has ? done : text}</Link>;
}

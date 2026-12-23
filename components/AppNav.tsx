"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DemoBar } from "./Demo";
import { Icon, type IconName } from "./Icon";
import { Logo } from "./Logo";

const TABS: [string, string, IconName][] = [["/plan", "Diet plan", "diet"], ["/workout", "Workout", "workout"], ["/recipes", "Recipes", "book"], ["/target", "My target", "today"], ["/account", "Account", "account"]];

export function AppNav() {
  const path = usePathname();
  return (
    <>
    <DemoBar />
    <div className="app-nav">
      <Link href="/" className="app-home" aria-label="RepNest home"><Logo size={30} /></Link>
      <nav aria-label="Main">
        {TABS.map(([href, name, icon]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : path.startsWith(`${href}/`) ? "true" : undefined}><Icon name={icon} />{name}</Link>
        ))}
      </nav>
    </div>
    </>
  );
}

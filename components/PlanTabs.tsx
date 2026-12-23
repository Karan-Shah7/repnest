"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function PlanTabs() {
  const path = usePathname();
  return (
    <nav className="page-tabs" aria-label="Diet plan">
      {[["/plan", "Week plan"], ["/plan/log", "Food log"]].map(([href, name]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</Link>)}
    </nav>
  );
}

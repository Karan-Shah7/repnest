"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="privacy">
      <title>Something went wrong | RepNest</title>
      <Link href="/" aria-label="RepNest home"><Logo size={34} /></Link>
      <h1 className="wide">Something went wrong</h1>
      <p role="alert">This page could not open. What you saved is still there. Try again, and if that does not help, reload the page.</p>
      <div className="own-actions"><button type="button" className="btn" onClick={() => retry()}>Try again</button><Link className="btn btn-line" href="/">Go to the home page</Link></div>
    </main>
  );
}

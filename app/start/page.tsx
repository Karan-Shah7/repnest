import { Suspense } from "react";
import { Setup } from "@/components/Setup";

export const metadata = { title: "Set up your plan" };

export default function Page() {
  return <Suspense fallback={<main className="setup" aria-busy="true" />}><Setup /></Suspense>;
}

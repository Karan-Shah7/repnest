import { Suspense } from "react";
import { AppNav } from "@/components/AppNav";
import { MyRecipeView } from "@/components/MyRecipeView";

export const metadata = { title: "My recipe" };

export default function Page() {
  return <><AppNav /><Suspense fallback={<main className="app" aria-busy="true" />}><MyRecipeView /></Suspense></>;
}

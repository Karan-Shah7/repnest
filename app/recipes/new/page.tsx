import { Suspense } from "react";
import { AppNav } from "@/components/AppNav";
import { RecipeForm } from "@/components/RecipeForm";

export const metadata = { title: "Add or edit a recipe" };

export default function Page() {
  return <><AppNav /><Suspense fallback={<main className="app" aria-busy="true" />}><RecipeForm /></Suspense></>;
}

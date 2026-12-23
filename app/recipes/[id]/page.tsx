import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/AppNav";
import { RecipeView } from "@/components/RecipeView";
import { METHOD } from "@/lib/recipe-steps";
import { RECIPES, getRecipe } from "@/lib/recipes";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => RECIPES.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: Props) {
  return { title: getRecipe((await params).id)?.name ?? "Recipe" };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  if (!getRecipe(id) || !METHOD[id]) notFound();
  return <><AppNav /><Suspense fallback={<main className="app" aria-busy="true" />}><RecipeView id={id} method={METHOD[id]} /></Suspense></>;
}

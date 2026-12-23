"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type MyRecipe, loadMine, saveMine } from "@/lib/my-recipes";
import { RecipeView } from "./RecipeView";
import { useSession } from "./Session";

export function MyRecipeView() {
  const router = useRouter();
  const { version } = useSession();
  const id = useSearchParams().get("id");
  const [recipe, setRecipe] = useState<MyRecipe | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const ask = useRef<HTMLDialogElement>(null);
  useEffect(() => setRecipe(loadMine().find((r) => r.id === id) ?? null), [id, version]);

  if (recipe === undefined) return <main className="app" aria-busy="true" />;
  if (!recipe) return (
    <main className="app">
      <h1 className="wide">Recipe not found</h1>
      <p className="help">It may have been deleted, or added in another browser.</p>
      <div className="own-actions"><Link className="btn" href="/recipes?show=mine">See my recipes</Link></div>
    </main>
  );

  const remove = () => {
    if (saveMine(loadMine().filter((r) => r.id !== recipe.id))) router.replace("/recipes?show=mine");
    else setFailed(true);
  };

  return (
    <>
      <RecipeView key={recipe.id} id={recipe.id} method={recipe} own={
        <div className="own-actions">
          <Link className="btn btn-line" href={`/recipes/new?id=${recipe.id}`}>Edit recipe</Link>
          <button type="button" className="btn btn-line" onClick={() => ask.current?.showModal()}>Delete</button>
        </div>
      } />
      <dialog ref={ask} className="sheet" aria-labelledby="delete-title" onClick={(e) => { if (e.target === e.currentTarget) ask.current?.close(); }}>
        <div className="sheet-body">
          <h2 id="delete-title" className="wide">Delete {recipe.name}?</h2>
          <p className="help">This cannot be undone. If it is in your diet plan, we will put a similar meal in its place.</p>
          {failed && <p className="error" role="alert">This browser would not save the change, so the recipe is still here.</p>}
          <div className="own-actions">
            <button type="button" className="btn btn-line" onClick={() => ask.current?.close()}>Keep it</button>
            <button type="button" className="btn" onClick={remove}>Delete recipe</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

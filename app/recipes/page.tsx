import { AppNav } from "@/components/AppNav";
import { RecipesView } from "@/components/RecipesView";

export const metadata = { title: "Recipes", description: "Home-style recipes with calories, protein, carbs and fat worked out from the ingredients." };

export default function Page() {
  return <><AppNav /><RecipesView /></>;
}

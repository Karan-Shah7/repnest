import { AppNav } from "@/components/AppNav";
import { FoodLogView } from "@/components/FoodLogView";

export const metadata = { title: "Food log" };

export default function Page() {
  return <><AppNav /><FoodLogView /></>;
}

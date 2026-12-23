import { AppNav } from "@/components/AppNav";
import { PlanView } from "@/components/PlanView";

export const metadata = { title: "Diet plan" };

export default function Page() {
  return <><AppNav /><PlanView /></>;
}

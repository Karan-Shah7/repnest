import { AppNav } from "@/components/AppNav";
import { WorkoutSetup } from "@/components/WorkoutSetup";

export const metadata = { title: "Set up your workout plan" };

export default function Page() {
  return <><AppNav /><WorkoutSetup /></>;
}

import { AppNav } from "@/components/AppNav";
import { WorkoutView } from "@/components/WorkoutView";

export const metadata = { title: "Workout" };

export default function Page() {
  return <><AppNav /><WorkoutView /></>;
}

import { AppNav } from "@/components/AppNav";
import { WorkoutLog } from "@/components/WorkoutLog";

export const metadata = { title: "Log your workout" };

export default function Page() {
  return <><AppNav /><WorkoutLog /></>;
}

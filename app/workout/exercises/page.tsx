import { AppNav } from "@/components/AppNav";
import { ExerciseLibrary } from "@/components/ExerciseLibrary";

export const metadata = { title: "Exercise library" };

export default function Page() {
  return <><AppNav /><ExerciseLibrary /></>;
}

import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/AppNav";
import { ExerciseView } from "@/components/ExerciseView";
import { EXERCISES, getExercise } from "@/lib/exercises";
import { HOWTO } from "@/lib/howto";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => EXERCISES.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: Props) {
  return { title: getExercise((await params).id)?.name ?? "Exercise" };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  if (!getExercise(id)) notFound();
  return <><AppNav /><Suspense fallback={<main className="app" aria-busy="true" />}><ExerciseView id={id} howto={HOWTO[id]} /></Suspense></>;
}

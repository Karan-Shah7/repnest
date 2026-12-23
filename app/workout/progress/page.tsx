import { AppNav } from "@/components/AppNav";
import { ProgressView } from "@/components/ProgressView";

export const metadata = { title: "Your progress" };

export default function Page() {
  return <><AppNav /><ProgressView /></>;
}

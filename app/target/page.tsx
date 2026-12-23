import { AppNav } from "@/components/AppNav";
import { TargetView } from "@/components/TargetView";

export const metadata = { title: "Your daily target" };

export default function Page() {
  return <><AppNav /><TargetView /></>;
}

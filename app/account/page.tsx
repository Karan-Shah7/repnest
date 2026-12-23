import { AccountView } from "@/components/AccountView";
import { AppNav } from "@/components/AppNav";

export const metadata = { title: "Account" };

export default function Page() {
  return <><AppNav /><AccountView /></>;
}

import { AdminView } from "@/components/AdminView";
import { AppNav } from "@/components/AppNav";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function Page() {
  return <><AppNav /><AdminView /></>;
}

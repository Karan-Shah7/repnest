import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="privacy">
      <Link href="/" aria-label="RepNest home"><Logo size={34} /></Link>
      <h1 className="wide">Page not found</h1>
      <p>This page does not exist, or it has moved.</p>
      <div className="own-actions"><Link className="btn" href="/">Go to the home page</Link></div>
    </main>
  );
}

import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { SessionProvider } from "@/components/Session";
import { SITE } from "@/lib/site";
import "./globals.css";
import "./setup.css";
import "./bmi.css";
import "./app.css";
import "./account.css";
import "./workout.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], display: "swap", variable: "--font-archivo" });

export const metadata: Metadata = {
  title: { default: `${SITE.name}: diet and workout plans for your goal`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "black" },
};

export const viewport: Viewport = { themeColor: "#000000", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body><SessionProvider>{children}</SessionProvider></body>
    </html>
  );
}

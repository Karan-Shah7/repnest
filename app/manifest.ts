import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Lets phones and computers install the site as an app. It opens on the diet plan, which sends new people to log in. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${SITE.name}: diet and workout plans`,
    short_name: SITE.name,
    description: SITE.description,
    start_url: "/plan",
    scope: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    categories: ["fitness", "health", "food"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

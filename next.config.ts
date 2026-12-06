import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

// Development only. Next.js blocks its dev resources when the page is opened through
// another address than localhost (127.0.0.1 or this computer's Wi-Fi IP, as printed by
// "npm run dev" under "Network"). The page then loads but never becomes interactive:
// buttons don't respond and changes don't appear. Allow this computer's own addresses.
const ownAddresses = [
  "127.0.0.1",
  ...Object.values(networkInterfaces())
    .flatMap((list) => list ?? [])
    .filter((i) => i.family === "IPv4" && !i.internal)
    .map((i) => i.address),
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ownAddresses,
  // E2E builds use their own folder so they never overwrite a normal build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  // Development only: keep the Next.js badge away from the builder's "Add Section" button.
  devIndicators: { position: "bottom-right" },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

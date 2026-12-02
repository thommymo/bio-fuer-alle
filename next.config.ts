import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lokale Entwicklungs-DB (PGlite) nicht bundlen.
  serverExternalPackages: ["@electric-sql/pglite"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "biofueralle.ch", pathname: "/media/**" }],
  },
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

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Pages from before businesses existed now live under the public demo business.
  async redirects() {
    return [
      { source: "/app/owner/:id", destination: "/app/b/demo/owners/:id", permanent: false },
      { source: "/app/:page(sales|owners|split|activity)", destination: "/app/b/demo/:page", permanent: false },
    ];
  },
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

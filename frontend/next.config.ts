import type { NextConfig } from "next";

// This is a client-side admin app: every page loads its data in the browser
// with the admin's token, so there is nothing to prerender or cache on the
// server. Cache Components / partial prefetching are left off for that reason.
const nextConfig: NextConfig = {
  agentRules: false,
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

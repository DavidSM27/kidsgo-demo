import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Que `next dev` no cree ni modifique AGENTS.md en la raíz.
  agentRules: false,
  experimental: { agentUpgrade: false, agentFeedback: false },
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

import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  generateBuildId: async () => {
    const pinnedBuildId = process.env.NOTEBOOKS_BUILD_ID;
    if (pinnedBuildId) {
      if (!/^[0-9a-f]{40}$/i.test(pinnedBuildId)) {
        throw new Error("NOTEBOOKS_BUILD_ID must be a full Git commit SHA.");
      }
      return pinnedBuildId;
    }

    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  },
};

export default nextConfig;

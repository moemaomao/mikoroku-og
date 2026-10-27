import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow external cover images in OG rendering
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
};

export default nextConfig;

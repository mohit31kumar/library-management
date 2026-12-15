import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The HTTP listener advertises only its known private addresses to dev assets.
  allowedDevOrigins: (process.env.LIBRARY_HTTP_HOSTS ?? "").split(",").filter(Boolean),
};

export default nextConfig;

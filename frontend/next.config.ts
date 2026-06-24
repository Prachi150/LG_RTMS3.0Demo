import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static (CSR) deployment: emit a fully static site into `out/`
  output: "export",
  // The static export has no Image Optimization server, so next/image
  // must serve images unoptimized.
  images: { unoptimized: true },
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Remotion's bundler/renderer spawn Chrome + FFmpeg and must not be bundled by Next.
  serverExternalPackages: [
    // the scene coder test-runs scene code on the server with the drawing kit, which imports remotion:
    // loaded by Node (not bundled into the server-component layer) it gets the React it expects
    "remotion",
    "@remotion/bundler",
    "@remotion/renderer",
    "@remotion/cli",
    "esbuild",
    "msedge-tts",
    "music-metadata",
  ],
  images: { unoptimized: true },
};

export default nextConfig;

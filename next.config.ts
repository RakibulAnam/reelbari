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
  // generated data the server reads by path at run time is never copied into a route's traced files
  // (the demo's audio and sound cache alone were 700 MB in every route's trace)
  outputFileTracingExcludes: {
    "*": ["public/demo/**", "public/sound-cache/**", "public/showcase/**", ".sound-cache/**", ".remotion-bundle/**", ".demo/**", "test-videos/**", "backups/**"],
  },
};

export default nextConfig;

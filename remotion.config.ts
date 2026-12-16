import { Config } from "@remotion/cli/config";

// Used by `npm run remotion:studio` and the Remotion CLI.
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
// "angle" uses the host GPU driver if present; "swangle" is pure CPU (SwiftShader) and works on any server.
Config.setChromiumOpenGlRenderer(process.platform === "darwin" ? "angle" : "swangle");

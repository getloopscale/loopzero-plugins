import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "react/index": "src/react/index.ts",
  },
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
  external: [
    "loopzero",
    "@getloopscale/loopzero-sdk",
    "@getloopscale/loopzero-plugin-realtime",
    "@getloopscale/loopzero-plugin-rate-limit",
    "@getloopscale/loopzero-plugin-canvas",
    "@getloopscale/loopzero-plugin-voice",
    "@getloopscale/loopzero-ui",
    "zod",
    "react",
  ],
});

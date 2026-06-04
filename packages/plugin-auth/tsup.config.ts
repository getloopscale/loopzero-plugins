import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
  external: [
    "@getloopscale/loopzero-sdk",
    "loopzero",
    "@getloopscale/loopzero-auth-google",
    "@getloopscale/loopzero-auth-github",
    "@getloopscale/loopzero-auth-magic-link",
  ],
});

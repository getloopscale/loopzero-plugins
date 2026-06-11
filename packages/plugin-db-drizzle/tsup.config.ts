import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
  external: [
    "@getloopscale/loopzero-orm",
    "drizzle-orm",
    "drizzle-kit",
    "reflect-metadata",
    "loopzero",
    "node:child_process",
    "node:path",
    "node:fs",
  ],
});

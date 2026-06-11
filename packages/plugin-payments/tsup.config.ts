import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
  external: [
    "stripe",
    "loopzero",
    "@getloopscale/loopzero-orm",
    "drizzle-orm",
    "reflect-metadata",
  ],
});

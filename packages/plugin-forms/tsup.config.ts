import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
  external: [
    "react",
    "react-dom",
    "react-hook-form",
    "@hookform/resolvers",
    "@hookform/resolvers/zod",
    "zod",
    "loopzero",
    "@getloopscale/loopzero-react",
    "@getloopscale/loopzero-ui",
    "@getloopscale/loopzero-ui/form-field",
  ],
});

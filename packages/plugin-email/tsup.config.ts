import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
  external: [
    "resend",
    "loopzero",
    "react",
    "@react-email/render",
    "@react-email/components",
    "@getloopscale/loopzero-auth-magic-link",
  ],
});

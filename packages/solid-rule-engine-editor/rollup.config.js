import nodeResolve from "@rollup/plugin-node-resolve";
import typescript from "@rollup/plugin-typescript";
import commonjs from "@rollup/plugin-commonjs";
import css from "rollup-plugin-css-only";
import { fileURLToPath } from "node:url";

export default [
  {
    input: "src/index.ts",
    output: [
      {
        file: "dist/solid-rule-engine-editor.cjs.js",
        format: "cjs"
      },
      {
        file: "dist/solid-rule-engine-editor.esm.js",
        format: "es"
      }
    ],
    plugins: [
      css({ output: "solid-rule-engine-editor.css" }),
      nodeResolve({
        extensions: [".js", ".ts", ".tsx"]
      }),
      commonjs({
        include: "node_modules/**"
      }),
      typescript({
        tsconfig: "tsconfig.json"
      })
    ],
    external: ["solid-js", "solid-js/web"]
  }
];
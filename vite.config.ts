// SPDX-License-Identifier: Apache-2.0
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };
const PDF_DECODERS = [
  "jbig2_nowasm_fallback.js",
  "openjpeg_nowasm_fallback.js",
  "LICENSE_JBIG2",
  "LICENSE_OPENJPEG",
  "LICENSE_PDFJS_JBIG2",
  "LICENSE_PDFJS_OPENJPEG",
];

function pdfDecoders(): Plugin {
  return {
    name: "pdf-decoders",
    generateBundle() {
      for (const name of PDF_DECODERS) {
        this.emitFile({ type: "asset", fileName: `pdfjs/${name}`, source: readFileSync(new URL(`./node_modules/pdfjs-dist/wasm/${name}`, import.meta.url)) });
      }
    },
  };
}

export default defineConfig({
  root: "web",
  base: "/apps/calendar/",
  plugins: [react(), pdfDecoders()],
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(version),
  },
  build: {
    outDir: "../ui",
    emptyOutDir: true,
    license: { fileName: "licenses.md" },
    chunkSizeWarningLimit: 2000,
  },
});

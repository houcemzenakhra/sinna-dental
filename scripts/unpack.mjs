// Expands bundle.br (brotli-compressed JSON {path: content}) before the build.
// Used only for direct uploads to Vercel; a no-op when building from the git tree.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { dirname } from "node:path";

if (existsSync("bundle.br")) {
  const files = JSON.parse(brotliDecompressSync(readFileSync("bundle.br")).toString("utf8"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  console.log(`unpacked ${Object.keys(files).length} files`);
}

// Expands the upload bundle before the build: bundle/part* is a brotli-compressed JSON {path: content}
// split in parts; bundle/delta*, bundle/patch* and bundle/fix* and bundle/upd* (optional) are later layers whose files override earlier ones.
// Used only for direct uploads to Vercel; a no-op when building from the git tree.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { dirname } from "node:path";

const list = existsSync("bundle") ? readdirSync("bundle").sort() : [];
let total = 0;
for (const prefix of ["part", "delta", "patch", "fix", "upd", "web"]) {
  const parts = list.filter((f) => f.startsWith(prefix));
  if (!parts.length) continue;
  const buf = Buffer.concat(parts.map((f) => readFileSync(`bundle/${f}`)));
  const files = JSON.parse(brotliDecompressSync(buf).toString("utf8"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  total += Object.keys(files).length;
}
if (total) console.log(`unpacked ${total} files`);

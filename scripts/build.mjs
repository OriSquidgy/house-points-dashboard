import { cp, copyFile, mkdir, readdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "dist");

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

// Publish only browser assets. Python tools and credentials stay outside dist.
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (entry.isFile() && /\.(html|js|png|jpg|jpeg|svg|ico)$/.test(entry.name)) {
    await copyFile(join(root, entry.name), join(output, entry.name));
  }
}

for (const directory of ["templates", "static", "data"]) {
  await cp(join(root, directory), join(output, directory), { recursive: true });
}

// Serve the main dashboard at / while keeping existing template links working.
await copyFile(join(root, "templates/index.html"), join(output, "index.html"));
console.log("Built static dashboard in dist/");

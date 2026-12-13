import { copyFile, readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";

// The static router requests dotted segment names, but Next exports nested folders.
// Preserve the originals for clients that request the nested paths.
async function visit(dir, route = dir) {
  for (const file of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, file.name);
    if (file.isDirectory()) {
      if (file.name === "_next" || file.name === "assets") continue;
      await visit(path, file.name.startsWith("__next.") || route !== dir ? route : path);
    } else if (dir !== route && file.name.endsWith(".txt")) {
      await copyFile(path, join(route, relative(route, path).split(sep).join(".")));
    }
  }
}

await visit("out");

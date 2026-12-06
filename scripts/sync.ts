// Local development: copies the built package into an app's node_modules (no symlink, so the
// app's own React and Motion are used), e.g. `bun run sync ../portal/apps/dashboard`.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

const targets = process.argv.slice(2);
if (targets.length === 0) throw new Error("usage: bun run sync <app directory>…");
for (const app of targets) {
  const into = path.resolve(app, "node_modules/@ncku-hsulab/ui");
  rmSync(path.join(into, "dist"), { recursive: true, force: true });
  mkdirSync(into, { recursive: true });
  cpSync("dist", path.join(into, "dist"), { recursive: true });
  cpSync("package.json", path.join(into, "package.json"));
  console.log(`synced → ${into}`);
}

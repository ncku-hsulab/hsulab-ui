// Copies the stylesheets next to the compiled components (dist/styles), where `@source "../"`
// points Tailwind at dist.
import { cpSync } from "node:fs";

cpSync("src/styles", "dist/styles", { recursive: true });

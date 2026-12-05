import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "dist");
const publicFiles = [
  "about.html",
  "contact.html",
  "dashboard.html",
  "forgot-password.html",
  "index.html",
  "industries.html",
  "login.html",
  "pricing.html",
  "register.html"
];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const entry of [...publicFiles, "assets", "pages"]) {
  await cp(path.join(root, entry), path.join(output, entry), { recursive: true });
}

console.log(`Prepared Cloudflare Pages static files in ${output}`);

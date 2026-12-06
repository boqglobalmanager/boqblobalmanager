import { spawn } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const services = [
  { name: "site", args: ["run", "dev:site"] },
  { name: "api", args: ["run", "dev:api"] }
];

const children = services.map(({ name, args }) => {
  const isWindows = process.platform === "win32";
  const child = spawn(npm, args, {
    stdio: "inherit",
    shell: isWindows,
    detached: !isWindows
  });
  child.on("error", (error) => {
    console.error(`[${name}] Could not start: ${error.message}`);
    stop(1);
  });
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`[${name}] stopped${code ? ` with exit code ${code}` : ""}`);
      stop(code || 1);
    }
  });
  return child;
});

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.killed || !child.pid) continue;
    if (process.platform === "win32") {
      child.kill("SIGTERM");
    } else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch (_) {
        child.kill("SIGTERM");
      }
    }
  }
  process.exitCode = code;
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

console.log("Starting BOQ Global Manager site (http://localhost:4173) and API (http://localhost:4000)...");

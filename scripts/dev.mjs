import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadEnvFile } from "node:process";

try {
  loadEnvFile(".env");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  console.warn("[dev] .env was not found; starting with the current shell environment.");
}

// Providers display app passwords in groups (for example: "abcd efgh ...").
// SMTP expects the same token without formatting whitespace.
if (process.env.SMTP_PASS) {
  process.env.SMTP_PASS = process.env.SMTP_PASS.replace(/\s+/g, "");
}

const windows = process.platform === "win32";
const runtimeDir = path.resolve(".dev");
const pidFile = path.join(runtimeDir, "dev.pid");
const frontendPort = process.env.FRONTEND_PORT || "3000";
const backendPort = process.env.BACKEND_PORT || process.env.PORT || "8080";
const backend = {
  name: `backend on http://localhost:${backendPort}`,
  cmd: windows ? "mvn.cmd" : "mvn",
  args: ["-f", "backend/pom.xml", "spring-boot:run"],
  env: { ...process.env, PORT: backendPort },
};
const frontend = {
  name: `frontend on http://localhost:${frontendPort}`,
  cmd: windows ? "npx.cmd" : "npx",
  args: ["next", "dev", "--port", frontendPort],
  env: { ...process.env, PORT: frontendPort },
};

const children = [];
let stopping = false;

fs.mkdirSync(runtimeDir, { recursive: true });
fs.writeFileSync(pidFile, `${process.pid}\n`);

const removePidFile = () => {
  try {
    if (fs.readFileSync(pidFile, "utf8").trim() === String(process.pid)) fs.rmSync(pidFile);
  } catch {}
};

const stop = (exitCode = 0) => {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;

  for (const child of children) {
    if (child.exitCode !== null || child.killed) continue;
    try {
      if (windows) child.kill("SIGTERM");
      else process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
  }
};

const startService = ({ name, cmd, args, env }) => {
  console.log(`[dev] Starting ${name}...`);
  const child = spawn(cmd, args, {
    stdio: "inherit",
    env,
    shell: windows,
    detached: !windows,
  });

  child.on("error", (error) => {
    console.error(`[dev] Could not start ${name}: ${error.message}`);
    stop(1);
  });
  child.on("exit", (code, signal) => {
    if (stopping) return;
    console.error(`[dev] ${name} stopped (${signal || `exit code ${code ?? 1}`}); stopping both servers.`);
    stop(code || 1);
  });

  children.push(child);
  return child;
};

const waitForBackend = async () => {
  const healthUrl = `http://127.0.0.1:${backendPort}/api/health`;
  const deadline = Date.now() + 90_000;

  console.log(`[dev] Waiting for backend health at ${healthUrl}...`);
  while (!stopping && Date.now() < deadline) {
    try {
      const response = await fetch(healthUrl, { signal: AbortSignal.timeout(2_000) });
      if (response.ok) {
        console.log("[dev] Backend is healthy. Starting frontend...");
        return;
      }
    } catch {
      // Spring is still compiling or connecting to the database.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(`Backend did not become healthy within 90 seconds (${healthUrl}).`);
};

startService(backend);
try {
  await waitForBackend();
  if (!stopping) startService(frontend);
} catch (error) {
  console.error(`[dev] ${error.message}`);
  stop(1);
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
process.on("SIGHUP", () => stop(0));
process.on("exit", removePidFile);


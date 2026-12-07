import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] === 'all' ? 'all' : 'web';
const isWindows = process.platform === 'win32';
const npmCommand = isWindows ? 'npm.cmd' : 'npm';
// When this script runs through `npm run`, npm exposes its own JS entry point.
// Spawning that with the current Node binary avoids Windows `.cmd` shell rules.
const npmExecPath = process.env.npm_execpath;
const runNpmCli = Boolean(npmExecPath && /\.(?:c?js|mjs)$/i.test(npmExecPath));
const DEFAULT_PORT = 4000;
const HEALTH_TIMEOUT_MS = 45_000;

function spawnNpm(args, options) {
  if (runNpmCli) {
    return spawn(process.execPath, [npmExecPath, ...args], options);
  }
  return spawn(npmCommand, args, { ...options, shell: isWindows });
}

let backend = null;
let web = null;
let backendPort = DEFAULT_PORT;
let stopping = false;
let webStarted = false;

function pipeWithPrefix(child, prefix, onStdoutLine) {
  let stdoutBuffer = '';
  let stderrBuffer = '';

  child.stdout?.setEncoding('utf8');
  child.stderr?.setEncoding('utf8');

  child.stdout?.on('data', (chunk) => {
    stdoutBuffer += chunk;
    const lines = stdoutBuffer.split(/\r?\n/);
    stdoutBuffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.length > 0) {
        process.stdout.write(`${prefix} ${line}\n`);
        onStdoutLine?.(line);
      }
    }
  });

  child.stderr?.on('data', (chunk) => {
    stderrBuffer += chunk;
    const lines = stderrBuffer.split(/\r?\n/);
    stderrBuffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.length > 0) process.stderr.write(`${prefix} ${line}\n`);
    }
  });

  // Flush a final line that never ended with a newline.
  child.on('close', () => {
    if (stdoutBuffer) {
      process.stdout.write(`${prefix} ${stdoutBuffer}\n`);
      onStdoutLine?.(stdoutBuffer);
      stdoutBuffer = '';
    }
    if (stderrBuffer) {
      process.stderr.write(`${prefix} ${stderrBuffer}\n`);
      stderrBuffer = '';
    }
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function isHealthy(port) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2_000);
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });
    if (!response.ok) return false;
    const body = await response.json();
    return body?.status === 'ok';
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function waitForBackend() {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;
  while (Date.now() < deadline) {
    // Read the port every iteration so a custom PORT printed by the backend is
    // picked up even when startup takes longer than the initial delay.
    if (await isHealthy(backendPort)) return true;
    if (!backend || backend.exitCode !== null) return false;
    await delay(500);
  }
  return false;
}

function killTree(child, signal = 'SIGTERM') {
  if (!child || child.exitCode !== null) return;
  try {
    if (isWindows) {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else if (child.processGroup) {
      // The backend is spawned detached, so signal its whole process group
      // (npm -> tsx) instead of only the npm wrapper.
      process.kill(-child.pid, signal);
    } else {
      child.kill(signal);
    }
  } catch {
    // Best-effort shutdown; the process is already gone or cannot be signalled.
  }
}

function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  console.log('[dev] Stopping development processes...');
  killTree(web);
  killTree(backend);
  setTimeout(() => {
    killTree(web, 'SIGKILL');
    killTree(backend, 'SIGKILL');
    process.exit(code);
  }, 1_000);
}

function startWeb() {
  if (stopping || webStarted) return;
  webStarted = true;
  const args = mode === 'web' ? ['run', 'web'] : ['start'];
  console.log(`[dev] Backend is healthy on port ${backendPort}. Starting ${mode === 'web' ? 'Expo Web' : 'Expo'}...`);
  const webEnv = { ...process.env };
  if (mode === 'web') webEnv.BROWSER = 'none';
  web = spawnNpm(args, {
    cwd: projectRoot,
    env: webEnv,
    stdio: ['inherit', 'pipe', 'pipe'],
    // Expo reads keyboard shortcuts from stdin, so it must stay in the
    // terminal's foreground process group.
    detached: false,
  });
  pipeWithPrefix(web, '[web]');
  web.on('exit', (code, signal) => {
    if (stopping) return;
    if (signal) console.error(`[dev] Expo stopped with signal ${signal}`);
    shutdown(code ?? 0);
  });
  web.on('error', (error) => {
    console.error(`[dev] Failed to start Expo: ${error.message}`);
    shutdown(1);
  });
}

function startBackend() {
  console.log('[dev] Starting backend...');
  backend = spawnNpm(['run', 'dev'], {
    cwd: path.join(projectRoot, 'backend'),
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: !isWindows,
  });
  backend.processGroup = !isWindows;

  pipeWithPrefix(backend, '[backend]', (line) => {
    const match = line.match(/listening on port (\d+)/i);
    if (match) backendPort = Number(match[1]);
  });

  backend.on('error', (error) => {
    console.error(`[dev] Failed to start backend: ${error.message}`);
    shutdown(1);
  });

  backend.on('exit', (code, signal) => {
    if (stopping) return;
    if (signal) console.error(`[dev] Backend stopped with signal ${signal}`);
    else if (code !== 0) console.error(`[dev] Backend exited with code ${code}`);
    shutdown(code ?? 1);
  });

  void (async () => {
    // The backend prints its actual PORT, which also covers a custom value in
    // backend/.env without this script reading any .env file.
    await delay(1_000);
    if (stopping) return;
    if (!(await waitForBackend())) {
      if (!stopping) console.error('[dev] Backend did not become healthy in time.');
      shutdown(1);
      return;
    }
    startWeb();
  })();
}

function registerShutdown() {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, () => shutdown(0));
  }
  process.on('exit', () => {
    killTree(web);
    killTree(backend);
  });
}

registerShutdown();
startBackend();

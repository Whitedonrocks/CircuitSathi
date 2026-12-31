/**
 * Single-command MERN dev runner for CircuitSathi.
 * Usage: node mern   (or: npm run dev)
 *
 * Starts both Express API (./server) and Vite React client (./client)
 * concurrently with prefixed logs and clean process-tree shutdown on Ctrl+C.
 */
const { spawn, execFile } = require('child_process');
const path = require('path');

const ROOT = __dirname;
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const CYAN = '\x1b[36m';
const MAGENTA = '\x1b[35m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';

const services = [
  { name: 'SERVER', color: CYAN, cwd: path.join(ROOT, 'server'), args: ['run', 'dev'] },
  { name: 'CLIENT', color: MAGENTA, cwd: path.join(ROOT, 'client'), args: ['run', 'dev'] },
];

const children = [];
let shuttingDown = false;

function printPrefixed(label, color, stream, target) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      target.write(`${color}[${label}]${RESET} ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      target.write(`${color}[${label}]${RESET} ${buffer}\n`);
    }
  });
}

function killTree(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || !child.pid) {
      resolve();
      return;
    }
    if (isWin) {
      execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], () => resolve());
    } else {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        try {
          child.kill('SIGTERM');
        } catch {
          // already exited
        }
      }
      resolve();
    }
  });
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${YELLOW}Shutting down CircuitSathi server and client...${RESET}`);
  await Promise.all(children.map((c) => killTree(c)));
  process.exit(exitCode);
}

console.log(`${BOLD}${GREEN}==============================================${RESET}`);
console.log(`${BOLD}${GREEN}  CircuitSathi MERN Stack Starting...${RESET}`);
console.log(`  Frontend : http://localhost:5173`);
console.log(`  API      : http://localhost:5000/api/v1`);
console.log(`  Health   : http://localhost:5000/api/v1/health`);
console.log(`  Press Ctrl+C to stop both services.`);
console.log(`${BOLD}${GREEN}==============================================${RESET}\n`);

for (const svc of services) {
  const child = isWin
    ? spawn(`${npmCmd} ${svc.args.join(' ')}`, {
        cwd: svc.cwd,
        env: { ...process.env, FORCE_COLOR: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: true,
      })
    : spawn(npmCmd, svc.args, {
        cwd: svc.cwd,
        env: { ...process.env, FORCE_COLOR: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: true,
      });

  children.push(child);
  printPrefixed(svc.name, svc.color, child.stdout, process.stdout);
  printPrefixed(svc.name, svc.color, child.stderr, process.stderr);

  child.on('error', (err) => {
    console.error(`${svc.color}[${svc.name}]${RESET} Failed to start: ${err.message}`);
    if (!shuttingDown) shutdown(1);
  });

  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.log(`${svc.color}[${svc.name}]${RESET} Exited with code ${code ?? 0}.`);
      shutdown(code ?? 0);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

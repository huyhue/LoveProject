import { spawn } from 'node:child_process';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const spawnOptions = {
  stdio: 'inherit',
  shell: process.platform === 'win32',
};

const procs = [
  spawn(npmCmd, ['run', 'dev:web'], spawnOptions),
  spawn(npmCmd, ['run', 'dev:api'], spawnOptions),
];

function shutdown(signal) {
  for (const proc of procs) {
    if (!proc.killed) {
      proc.kill(signal);
    }
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

for (const proc of procs) {
  proc.on('exit', (code) => {
    if (code && code !== 0) {
      shutdown('SIGTERM');
      process.exit(code);
    }
  });
}

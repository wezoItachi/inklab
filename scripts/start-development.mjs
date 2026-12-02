import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vite = resolve(root, 'node_modules/vite/bin/vite.js');
const forwardedArgs = process.argv.slice(2);
if (forwardedArgs[0] === '--') forwardedArgs.shift();

const child = spawn(process.execPath, [vite, 'dev', ...forwardedArgs], {
  cwd: root,
  env: {
    ...process.env,
    MINIFLARE_REGISTRY_PATH: resolve(root, '.wrangler/registry'),
    WRANGLER_LOG_PATH: resolve(root, '.wrangler/logs'),
    WRANGLER_WRITE_LOGS: 'false',
    XDG_CONFIG_HOME: resolve(root, '.wrangler/config'),
  },
  stdio: ['pipe', 'inherit', 'inherit'],
  windowsHide: true,
});

let stopping = false;
const stopDevelopment = (signal) => {
  if (stopping) return;
  stopping = true;

  if (process.platform === 'win32' && child.pid) {
    const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    killer.on('error', () => child.kill());
    killer.on('exit', () => process.exit(0));
    return;
  }

  child.kill(signal);
};

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => stopDevelopment(signal));
}

process.stdin.on('data', (chunk) => {
  if (chunk.includes(3)) {
    stopDevelopment('SIGINT');
    return;
  }
  child.stdin.write(chunk);
});

child.on('error', (error) => {
  console.error(`无法启动本地开发服务器：${error.message}`);
  process.exitCode = 1;
});

child.on('close', (code, signal) => {
  process.exitCode =
    signal === 'SIGINT' || signal === 'SIGTERM' ? 0 : (code ?? 1);
  process.stdin.pause();
});

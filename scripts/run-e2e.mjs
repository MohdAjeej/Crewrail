import { spawn } from 'node:child_process';
import { once } from 'node:events';

const baseURL = 'http://127.0.0.1:5174';
const env = {
  ...process.env,
  VITE_API_MODE: 'mock',
  E2E_SERVER_MANAGED: 'true',
  E2E_BASE_URL: baseURL,
};

const server = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    '--configLoader',
    'runner',
    '--host',
    '127.0.0.1',
    '--port',
    '5174',
    '--strictPort',
    '--mode',
    'e2e',
  ],
  { stdio: 'inherit', env },
);
const serverExit = once(server, 'exit');

let runner;
let exitCode = 1;

try {
  let ready = false;
  for (let attempt = 0; attempt < 240; attempt += 1) {
    if (server.exitCode !== null) {
      const [code] = await serverExit;
      throw new Error(`Vite exited before becoming ready (code ${code ?? 'unknown'}).`);
    }

    try {
      const response = await fetch(baseURL);
      ready = response.ok;
    } catch {
      // Vite is still starting.
    }

    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  if (!ready) throw new Error('Timed out waiting for the E2E Vite server.');

  runner = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test'], {
    stdio: 'inherit',
    env,
  });
  const [code, signal] = await once(runner, 'exit');
  exitCode = code ?? (signal ? 1 : 0);
} catch (error) {
  console.error(error);
} finally {
  if (runner && runner.exitCode === null) runner.kill();
  if (server.exitCode === null) {
    server.kill();
    await Promise.race([
      serverExit,
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
  }
}

process.exitCode = exitCode;

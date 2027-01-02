import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'vite';

process.env.VITE_API_MODE = 'mock';
process.env.VITE_ENABLE_DEV_LOGIN = 'true';
process.env.VITE_OPTIONAL_MODULES ??= 'motor-coach,rail-safety,regulatory,training,workforce-groups,analytics';

// Wait for our own listener. A different process may already be serving the preferred port.
const server = await createServer({
  configLoader: 'runner',
  mode: 'e2e',
  server: { host: '127.0.0.1', port: 5174, strictPort: false, open: false },
});

try {
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === 'string') throw new Error('Missing Vite test listener');
  const runner = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: {
      ...process.env,
      E2E_SERVER_MANAGED: 'true',
      E2E_BASE_URL: `http://127.0.0.1:${address.port}`,
    },
  });
  const [code] = await once(runner, 'exit');
  process.exitCode = code ?? 1;
} finally {
  await server.close();
}

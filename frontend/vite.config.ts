/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backend = env.VITE_DEV_PROXY_TARGET || 'http://localhost:8082';
  // Opt-in, dev server only: builds never contain a proxy.
  const proxy = { target: backend, changeOrigin: true, secure: env.VITE_DEV_PROXY_INSECURE !== 'true' };
  return {
    plugins: [
      react(),
      {
        // Mocks are dev-only: drop the MSW service worker from production output unless explicitly enabled.
        name: 'crewrail-strip-mock-worker',
        apply: 'build',
        closeBundle() {
          if (env.VITE_ENABLE_MOCKS === 'true') return;
          const f = path.resolve(rootDir, 'dist/mockServiceWorker.js');
          if (fs.existsSync(f)) fs.rmSync(f);
        },
      },
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.svg', 'icons/*.png'],
        manifest: {
          name: 'CrewRail — ONTC Crew Management',
          short_name: 'CrewRail',
          description: 'Railway workforce management for Ontario Northland Transportation Commission',
          theme_color: '#0F172A',
          background_color: '#F8FAFC',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          globIgnores: ['**/mockServiceWorker.js'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/api\//, /^\/v1\//],
          // Protected API data is never cached by the service worker (NetworkOnly).
          runtimeCaching: [
            { urlPattern: ({ url }) => url.pathname.startsWith('/v1/') || url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
          ],
        },
      }),
    ],
    optimizeDeps: {
    // Pre-bundle lazily imported deps so the dev server doesn't reload mid-session on first use.
    include: [
      'react-hook-form', '@hookform/resolvers/zod', 'zod', 'recharts', '@tanstack/react-table', '@tanstack/react-virtual',
      '@fullcalendar/react', '@fullcalendar/daygrid', '@fullcalendar/timegrid', '@fullcalendar/list', '@fullcalendar/interaction',
      'cmdk', 'framer-motion', 'date-fns', 'date-fns-tz', 'msw/browser', 'sonner',
    ],
  },
  resolve: { alias: { '@': path.resolve(rootDir, 'src') } },
    server: {
      port: 5173,
      proxy: {
        '/api': proxy,
        '/v1': proxy,
      },
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            query: ['@tanstack/react-query', '@tanstack/react-table', '@tanstack/react-virtual', 'axios', 'zustand'],
            charts: ['recharts'],
            calendar: ['@fullcalendar/core', '@fullcalendar/react', '@fullcalendar/daygrid', '@fullcalendar/timegrid', '@fullcalendar/list', '@fullcalendar/interaction'],
            msal: ['@azure/msal-browser'],
            forms: ['react-hook-form', 'zod', '@hookform/resolvers'],
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
    },
  };
});

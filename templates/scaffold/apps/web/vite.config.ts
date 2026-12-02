import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';

const apiTarget = process.env['API_PROXY_TARGET'] ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Resolve @app/contracts to its TypeScript sources (fast HMR, no rebuild).
    conditions: ['source', ...defaultClientConditions],
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // Vite rejects unknown Host headers; allow the Cloudflare quick tunnel.
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
    watch: { usePolling: process.env['CHOKIDAR_USEPOLLING'] === 'true' },
  },
  build: {
    sourcemap: true,
  },
});

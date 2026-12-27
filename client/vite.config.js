import { defineConfig } from 'vite';
export default defineConfig({ esbuild: { jsx: 'automatic' }, server: { host: '0.0.0.0', proxy: { '/api': 'http://localhost:5000', '/ws': { target: 'ws://localhost:5000', ws: true } } }, preview: { host: '0.0.0.0' }, test: { environment: 'jsdom' } });

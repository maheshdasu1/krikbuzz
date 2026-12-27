import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './e2e', testMatch: /navigation\.spec\.js$/, use: { baseURL: 'http://127.0.0.1:5173' }, webServer: { command: 'npx vite --host 127.0.0.1', url: 'http://127.0.0.1:5173', reuseExistingServer: true, timeout: 60_000 } });

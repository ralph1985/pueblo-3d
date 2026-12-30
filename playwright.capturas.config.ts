// Capturas de un municipio en local (`npm run capturas`). Compila aparte y usa su propio puerto.
import { defineConfig } from '@playwright/test';
import base from './playwright.config';

const puerto = process.env.PUERTO_CAPTURAS ?? '43519';
const url = `http://127.0.0.1:${puerto}`;

export default defineConfig({
  ...base,
  testDir: './tests/capturas',
  outputDir: './test-results/capturas',
  use: { ...base.use, baseURL: url, storageState: undefined, trace: 'off' },
  webServer: {
    command: `vite build --outDir .capturas-dist && vite preview --outDir .capturas-dist --host 127.0.0.1 --port ${puerto} --strictPort`,
    url,
    timeout: 120_000,
  },
});

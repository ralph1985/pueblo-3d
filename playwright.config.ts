import { defineConfig } from '@playwright/test';
import { hardware, pending, preview, scene } from './tests/e2e/settings';

export default defineConfig({
  testDir: './tests/e2e',
  // En CI se reparte prueba a prueba entre varias máquinas; cada una las ejecuta de una en una.
  fullyParallel: !!process.env.CI,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  use: {
    browserName: 'chromium',
    channel: hardware ? 'chromium' : undefined,
    launchOptions: {
      args: [
        '--no-proxy-server',
        // Las pruebas del pronóstico interceptan la API; las demás nunca consultan el servicio.
        '--host-resolver-rules=MAP api.open-meteo.com ~NOTFOUND',
        ...(hardware
          ? ['--use-gl=angle', '--use-angle=gl-egl']
          : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
      ],
    },
    trace: 'retain-on-failure',
    // Con los tutoriales ya vistos, para que no se crucen en las demás pruebas.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: scene,
          localStorage: [
            { name: 'pueblo-tutorial', value: '1' },
            { name: 'pueblo-campo-tutorial', value: 'camara muros' },
            // Sin Navidad, para que nada dependa del día en que se ejecuten.
            { name: 'pueblo-ajustes', value: '{"navidad":"nunca"}' },
          ],
        },
      ],
    },
  },
  webServer: [
    {
      command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 43517 --strictPort',
      url: preview,
      timeout: 90_000,
    },
    ...(pending
      ? [
          {
            command:
              'vite build --mode e2e --outDir .playwright-dist && vite preview --mode e2e --outDir .playwright-dist --host 127.0.0.1 --port 43518 --strictPort',
            url: scene,
            timeout: 90_000,
          },
        ]
      : []),
  ],
});

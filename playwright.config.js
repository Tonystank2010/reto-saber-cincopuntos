import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'es-CO',
    viewport: { width: 420, height: 860 },
    // Las pruebas nunca salen a Supabase real: el juego trae configurada la nube de produccion y,
    // sin esto, crear una cuenta intentaba registrarla alli (lento e intermitente, y no es
    // hermetico). Las pruebas que necesitan la nube la simulan con page.route o window.supabase.
    launchOptions: { args: ['--host-resolver-rules=MAP *.supabase.co ~NOTFOUND'] }
  },
  webServer: {
    command: 'node tools/servidor-e2e.cjs 4173',
    port: 4173,
    reuseExistingServer: !process.env.CI
  },
  reporter: process.env.CI ? 'line' : 'list',
  // Regresion visual (tests/e2e/visual.spec.js): una carpeta por sistema
  // operativo. Windows, Linux y macOS dibujan las fuentes distinto; comparar
  // capturas entre sistemas da fallos falsos. Ver el comentario del spec.
  snapshotPathTemplate: '{testDir}/__capturas__/{platform}/{arg}{ext}',
  expect: {
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.01 }
  }
})

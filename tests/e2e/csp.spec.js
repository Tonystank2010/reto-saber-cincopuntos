import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// La CSP es obligatoria desde el 2 de diciembre de 2026 (vercel.json y servidor E2E).
// Esta prueba recorre las páginas públicas y los flujos principales del juego y falla
// si el navegador bloquea algo por la política.
function vigilar(page) {
  const violaciones = []
  page.on('console', m => { if (/Content Security Policy/i.test(m.text())) violaciones.push(m.text()) })
  return violaciones
}

test('las páginas públicas cargan sin violaciones de CSP', async ({ page }) => {
  const violaciones = vigilar(page)
  for (const ruta of ['/', '/index.html', '/legal/terminos.html', '/legal/privacidad.html', '/legal/cookies.html', '/legal/quienes-somos.html']) {
    const r = await page.goto(ruta)
    expect(r.headers()['content-security-policy']).toContain("object-src 'none'")
    await page.waitForLoadState('networkidle')
  }
  expect(violaciones).toEqual([])
})

test('el juego funciona con la CSP obligatoria', async ({ page }) => {
  const violaciones = vigilar(page)
  await createLocalAccount(page, 'E2E csp')
  // v112: la pestana Carreras solo existe con Saber Pro o Saber TyT
  await page.evaluate(() => { U().examen = 'Saber Pro'; save(); render() })
  for (const tab of ['camino', 'repaso', 'carreras', 'liga', 'perfil']) {
    await page.locator(`nav button[data-a="tab"][data-v="${tab}"]`).click()
    await page.waitForTimeout(300)
  }
  await page.locator('nav button[data-a="tab"][data-v="repaso"]').click()
  await page.locator('[data-rs97="1"] button[data-a="rs97p"]').first().click()
  await expect.poll(() => page.evaluate(() => (S.L && S.L.qs && S.L.qs.length) || 0)).toBeGreaterThan(0)
  await page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready)
  expect(violaciones).toEqual([])
})

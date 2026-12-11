import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v115 (11-dic): al terminar el examen de conocimientos basicos se recomienda una etapa por area
// y se ofrecen dos botones: empezar desde el inicio o arrancar de forma inteligente.
async function terminarDiag(page) {
  await page.evaluate(() => {
    S.tab = 'camino'; S.L = null; render()
    A.diag()
    const L = S.L
    // simula respuestas: Lectura 10/10, Matematicas 6/10, el resto 2/10
    L.hist = []
    L.qs.forEach((q, i) => { const a = q.area, n = L.qs.slice(0, i).filter(x => x.area === a).length
      const lim = a === 'Lectura Crítica' ? 10 : a === 'Matemáticas' ? 6 : 2
      L.hist.push({ a, ok: n < lim ? 1 : 0 }) })
    L.ok = L.hist.filter(h => h.ok).length; L.i = L.qs.length
    fin(); render()
  })
}

test('diagnóstico: etapa recomendada por área y arranque inteligente', async ({ page }) => {
  await createLocalAccount(page, 'E2E diag etapa')
  await terminarDiag(page)
  await expect(page.locator('[data-dgf]')).toBeVisible()
  await expect(page.locator('.dgf-f', { hasText: 'Lectura Crítica' })).toContainText('Etapa 5')
  await expect(page.locator('.dgf-f', { hasText: 'Matemáticas' })).toContainText('Etapa 3')
  await expect(page.locator('[data-a="dgini"][data-v="0"]')).toHaveText('Empezar desde el inicio')
  await page.locator('[data-a="dgini"][data-v="1"]').click()

  const r = await page.evaluate(() => ({ tab: S.tab, L: S.L, sk: ST(U()).sk, ini: ST(U()).ini,
    eLec: etapaDe(U(), 'Lectura Crítica'), eMat: etapaDe(U(), 'Matemáticas'), eIng: etapaDe(U(), 'Inglés') }))
  expect(r.tab).toBe('camino'); expect(r.L).toBe(null); expect(r.ini).toBe('intel')
  expect(r.eLec).toBe(4); expect(r.eMat).toBe(2); expect(r.eIng).toBe(0)

  // la primera leccion de la etapa recomendada esta abierta y las etapas anteriores no quedan bloqueadas
  await page.locator('[data-a="area"][data-v="Lectura Crítica"]').click()
  await expect(page.locator('.rs88et')).toContainText('ETAPA 5 DE')
  await expect(page.locator('.dot.hoy')).toBeEnabled()
  await page.locator('[data-a="etapas"]').first().click()
  await expect(page.locator('.rs64et[data-v="0"] .rs64st')).toHaveText('SALTADA · ABIERTA')

  // volver a empezar desde el inicio deja todo en la etapa 1
  await terminarDiag(page)
  await expect(page.locator('[data-dgf-ya]')).toBeVisible()
  await page.locator('[data-a="dgini"][data-v="0"]').click()
  expect(await page.evaluate(() => [ST(U()).ini, etapaDe(U(), 'Lectura Crítica')])).toEqual(['inicio', 0])
})

for (const w of [320, 1100]) {
  test(`diagnóstico: la tarjeta final cabe sin texto cortado a ${w} px`, async ({ page }) => {
    await createLocalAccount(page, 'E2E diag ' + w)
    await page.setViewportSize({ width: w, height: 900 })
    await terminarDiag(page)
    const fuera = await page.evaluate(() => [...document.querySelectorAll('[data-dgf], .dgf-f, .dgf-b button')]
      .filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1).length)
    expect(fuera).toBe(0)
  })
}

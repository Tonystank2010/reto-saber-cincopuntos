// 3-dic: accesos directos del icono (manifest shortcuts) y numero sobre el icono (Badging API).
import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('los accesos directos del manifest abren el juego con su seccion y el repaso arranca', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.json')).json()
  const urls = (manifest.shortcuts || []).map(s => new URL(s.url, 'http://localhost:4173/manifest.json'))
  expect(urls.map(u => u.pathname + u.search)).toEqual([
    '/juego/Reto-Saber.html?ir=repaso',
    '/juego/Reto-Saber.html?ir=simulacro'
  ])
  for (const u of urls) expect((await request.get(u.pathname)).ok()).toBe(true)

  await createLocalAccount(page, 'E2E atajo')
  await page.evaluate(() => {
    const u = U()
    u.onb = 1
    u.rev = [{ q: { id: 'e2e-atajo', enunciado: 'Pregunta de repaso', opciones: ['a', 'b', 'c', 'd'], respuesta: 'A', area: 'Matemáticas', competencia: 'x' }, pk: 'B', box: 0, due: 0 }]
    save()
  })
  await page.goto('/juego/Reto-Saber.html?ir=repaso')
  await page.waitForFunction(() => { try { return !!(S.L && S.L.kind === 'rev') } catch (e) { return false } }, null, { timeout: 15000 })
  await expect(page).toHaveURL(/\/juego\/Reto-Saber\.html$/)
})

test('el numero sobre el icono muestra los repasos pendientes de hoy y se borra en cero', async ({ page }) => {
  await page.addInitScript(() => {
    window.__insignia = []
    navigator.setAppBadge = n => { window.__insignia.push(n); return Promise.resolve() }
    navigator.clearAppBadge = () => { window.__insignia.push(0); return Promise.resolve() }
  })
  await createLocalAccount(page, 'E2E insignia')
  const q = (id, due) => ({ q: { id, enunciado: 'P ' + id, opciones: ['a', 'b', 'c', 'd'], respuesta: 'A', area: 'Matemáticas', competencia: 'x' }, pk: 'B', box: 0, due })
  await page.evaluate(([a, b, c]) => { U().rev = [a, b, c]; save(); render() },
    [q('e2e-1', 0), q('e2e-2', 0), q('e2e-3', Date.now() + 3 * 864e5)])
  expect(await page.evaluate(() => window.__insignia.at(-1))).toBe(2)
  await page.evaluate(() => { U().rev = []; save(); render() })
  expect(await page.evaluate(() => window.__insignia.at(-1))).toBe(0)
})

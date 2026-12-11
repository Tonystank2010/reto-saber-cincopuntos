// 3-dic: Liga con personas reales (plan de tres semanas, semana 2). Simula la nube interceptando
// rpc('rs_liga') y comprueba (v102: sin la marca "· nube" junto al nombre): XP semanal real sin escalar por el dia, que una
// cuenta local con el mismo nombre de una de la nube no se repite y que nunca se muestra un id.
import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('la liga muestra personas reales de la nube con su XP semanal y sin repetir ni mostrar ids', async ({ page }) => {
  await page.route('https://**.supabase.co/**', ruta => ruta.abort())
  await createLocalAccount(page, 'E2E liga real')

  // una cuenta local "Bruno" en la misma liga y semana: tambien llega de la nube, no debe repetirse
  await page.evaluate(() => {
    const u = U()
    const b = mkU('Bruno', 'bruno-local@reto.test', '')
    b.liga = u.liga; b.wk = wk(); b.wxp = 5
    DB.users['bruno-local@reto.test'] = b
    save()
  })

  const filas = await page.evaluate(() => {
    const u = U(), w = wk()
    return [
      { nombre: 'Ana Nube', liga: u.liga, wk: w, wxp: 37, xp: 400, ok: 20, tot: 30 },
      { nombre: 'Bruno', liga: u.liga, wk: w, wxp: 64, xp: 900, ok: 40, tot: 50 },
      { nombre: 'Otra liga', liga: (u.liga + 1) % 3, wk: w, wxp: 999, xp: 999, ok: 1, tot: 1 },
      { nombre: 'Semana pasada', liga: u.liga, wk: w - 1, wxp: 888, xp: 888, ok: 1, tot: 1 }
    ]
  })

  await page.locator('nav button[data-a="tab"][data-v="liga"]').click()
  await page.evaluate(f => {
    Object.defineProperty(window, 'RS_NUBE', { configurable: true, value: { url: 'https://ligas.test', clave: 'test-key' } })
    window.__llamadas = []
    window.supabase = {
      createClient: () => ({
        rpc: nombre => { window.__llamadas.push(nombre); return { limit: () => Promise.resolve({ data: f, error: null }) } }
      })
    }
    window.RS41.traerNube(true)
  }, filas)

  const ana = page.locator('.lg').filter({ hasText: 'Ana Nube' })
  await expect(ana).toBeVisible()
  await expect(ana).toContainText('37 XP')
  const bruno = page.locator('.lg').filter({ hasText: /Bruno/ })
  await expect(bruno).toHaveCount(1)
  await expect(bruno).not.toContainText('nube')
  await expect(ana).not.toContainText('· nube')
  await expect(bruno).toContainText('64 XP')
  await expect(page.locator('.lg').filter({ hasText: 'Otra liga' })).toHaveCount(0)
  await expect(page.locator('.lg').filter({ hasText: 'Semana pasada' })).toHaveCount(0)
  await expect(page.locator('.lg').filter({ hasText: 'E2E liga real (tú)' })).toBeVisible()
  expect(await page.evaluate(() => window.__llamadas)).toEqual(['rs_liga'])
  const texto = await page.locator('main').innerText()
  expect(texto).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
})

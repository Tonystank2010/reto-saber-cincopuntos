import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v110 (11-dic): panel de supervision compacto; «Exportar CSV» va junto a «Actualizar»,
// no dentro de la fila del primer estudiante.
test('panel de supervision: acciones con espacio y CSV fuera de la tabla', async ({ page }) => {
  await createLocalAccount(page, 'E2E panel')
  await page.evaluate(() => {
    RS27.sesion = () => 'uid'; RS27.cliente = () => null
    const s = RS59.supervision; s.rol = 'profesor'; s.plan = 'desarrollador'; s.grado = '11'; s.cuando = Date.now()
    s.filas = [{ id: 'a1', nombre: 'Valentina Rodríguez Gómez', grado: '11.º', puntos: 1250, baneado: false }]
    S.tab = 'perfil'; S.ptab = 'ajus'; render(); RS59.traer()
  })
  const p = page.locator('[data-rs59sup]')
  await expect(p.locator('table.rs59t')).toBeVisible()
  await expect(p.locator('table [data-a="rs63csv"]')).toHaveCount(0)
  await expect(p.locator('[data-a="rs59supref"] ~ [data-a="rs63csv"]')).toBeVisible()
  await expect(p.locator('.rs59n')).toContainText('11.º · 1250 monedas')
  const ban = await p.locator('[data-a="rs59bant"]').boundingBox()
  const sel = await p.locator('#rsbd-a1').boundingBox()
  expect(sel.width).toBeGreaterThan(90)
  expect(ban.width).toBeGreaterThan(60)
})

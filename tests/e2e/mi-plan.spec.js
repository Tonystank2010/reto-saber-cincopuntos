import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v111 (11-dic): tarjeta «Mi plan» nueva; el plan del desarrollador se reconoce y nada
// queda fuera de la tarjeta, ni en el celular ni en el computador.
for (const ancho of [320, 1100]) {
  test(`mi plan: plan actual marcado y sin texto fuera de la tarjeta (${ancho}px)`, async ({ page }) => {
    await createLocalAccount(page, 'E2E plan ' + ancho)
    await page.setViewportSize({ width: ancho, height: 900 })
    await page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'prog'; render() })
    const c = page.locator('[data-rs79pl]')
    await expect(c.locator('.pl79-it.on')).toContainText('Básico')
    await expect(c.locator('.pl79-it.on .pl79-ac')).toHaveText('Actual')
    await expect(c).not.toContainText('Desarrollador')
    await page.evaluate(() => { RS27.sesion = () => 'uid'; RS27.cliente = () => null; RS79.plan = 'desarrollador'; document.querySelector('[data-rs79pl]').remove(); RS63UI.inyectar() })
    await expect(c.locator('.pl79-it.on')).toContainText('Desarrollador')
    const fuera = await page.evaluate(() => {
      const card = document.querySelector('[data-rs79pl]'), r = card.getBoundingClientRect()
      return [...card.querySelectorAll('*')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.right > r.right + 0.5 || q.left < r.left - 0.5) }).length
    })
    expect(fuera).toBe(0)
  })
}

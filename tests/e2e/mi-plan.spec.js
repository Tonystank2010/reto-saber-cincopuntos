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

// v116 (11-dic): al tocar un plan se ven todos sus beneficios; solo uno abierto a la vez.
for (const ancho of [320, 1100]) {
  test(`mi plan: tocar un plan muestra sus beneficios (${ancho}px)`, async ({ page }) => {
    await createLocalAccount(page, 'E2E ben ' + ancho)
    await page.setViewportSize({ width: ancho, height: 900 })
    await page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'prog'; render() })
    const c = page.locator('[data-rs79pl]')
    for (const k of ['educativo', 'pro', 'premium']) await expect(c.locator(`[data-pl79="${k}"] .pl79-bn`)).toBeHidden()
    await c.locator('[data-pl79="premium"] summary').click()
    await expect(c.locator('[data-pl79="premium"] .pl79-bn')).toBeVisible()
    await expect(c.locator('[data-pl79="premium"] .pl79-bn')).toContainText('50 % de descuento')
    await c.locator('[data-pl79="educativo"] summary').click()
    await expect(c.locator('[data-pl79="educativo"] .pl79-bn')).toContainText('Panel del profesor')
    await expect(c.locator('[data-pl79="premium"] .pl79-bn')).toBeHidden()
    await c.locator('[data-pl79="pro"] summary').focus()
    await page.keyboard.press('Enter')
    await expect(c.locator('[data-pl79="pro"] .pl79-bn')).toContainText('colores premium')
    const fuera = await page.evaluate(() => {
      const card = document.querySelector('[data-rs79pl]'), r = card.getBoundingClientRect()
      return [...card.querySelectorAll('*')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.right > r.right + 0.5 || q.left < r.left - 0.5) }).length
    })
    expect(fuera).toBe(0)
  })
}

// v117 (11-dic): Premium da 1500 monedas de bonificacion, una sola vez.
test('premium: bonificacion unica de 1500 monedas', async ({ page }) => {
  await createLocalAccount(page, 'E2E bono')
  const r = await page.evaluate(() => {
    RS27.sesion = () => 'uid'
    const mo = () => Math.max(0, (U().xp|0) + (U().bono|0) - (U().gasto|0)), m0 = mo()
    RS79.plan = 'pro'; RS79bono()
    const mPro = mo()
    RS79.plan = 'premium'; RS79bono(); RS79bono()
    return { m0, mPro, m1: mo(), xp: U().xp }
  })
  expect(r.mPro).toBe(r.m0)
  expect(r.m1).toBe(r.m0 + 1500)
  expect(r.xp).toBe(0)
  await page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'prog'; render() })
  await page.locator('[data-pl79="premium"] summary').click()
  await expect(page.locator('[data-pl79="premium"] .pl79-bn')).toContainText('1500 monedas')
})

// v119 (11-dic): Premium paga la mitad en los articulos de avatar; el desarrollador los tiene incluidos.
test('tienda: descuento Premium en articulos y todo incluido para el desarrollador', async ({ page }) => {
  await createLocalAccount(page, 'E2E desc')
  for (const t of ['Omitir', 'Saltar']) { const b = page.getByRole('button', { name: t }); if (await b.count()) await b.first().click() }
  const fila = async plan => {
    await page.evaluate(p => { RS27.sesion = () => 'uid'; RS79.plan = p; U().xp = 5000; S.tab = 'tienda'; render() }, plan)
    return page.locator('button[data-v="a:9"], .rs42it:has(b:text("Sombrero vueltiao"))').first().innerText()
  }
  expect(await fila('basico')).toContain('700')
  const prem = await fila('premium')
  expect(prem).toContain('350')
  expect(await page.locator('.rs42it:has(b:text("Sombrero vueltiao")) s').innerText()).toBe('700')
  expect(await fila('desarrollador')).toContain('Incluido en tu plan')
  // comprar con Premium gasta 350, no 700
  await page.evaluate(() => { RS79.plan = 'premium'; const u = U(); u.gasto = 0; u.xp = 5000; A.rs42buy('a:9') })
  expect(await page.evaluate(() => U().gasto | 0)).toBe(350)
})

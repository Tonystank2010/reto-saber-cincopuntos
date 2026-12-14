import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

async function abrirPreguntaDelDia(page, nombre) {
  await createLocalAccount(page, nombre)
  const xpAntes = await page.evaluate(() => U().xp)
  await page.evaluate(() => {
    const u = U()
    // Mantén determinista el XP: la prueba existente de misiones verifica el bono pdd.
    u.mis = { d: day(), m: ['les'], p: {}, ok: [], tot: 0 }
    save()
    A.pdd()
  })
  await expect(page.locator('[data-a="pick"]')).toHaveCount(4)
  return xpAntes
}

test('pregunta del día es determinista en la fecha y se registra una sola vez', async ({ page }) => {
  const xpAntes = await abrirPreguntaDelDia(page, 'E2E pregunta diaria única')
  const id = await page.evaluate(() => S.L.qs[0].id)
  await page.evaluate(() => A.home())
  await page.evaluate(() => A.pdd())
  expect(await page.evaluate(() => S.L.qs[0].id)).toBe(id)

  await page.evaluate(() => {
    const q = S.L.qs[0]
    A.pick(q.respuesta)
    A.go()
    A.go()
  })
  await expect(page.locator('h2')).toContainText('Pregunta del día')
  const before = await page.evaluate(() => ({ xp: U().xp, pdd: U().pdd }))
  expect(before.pdd.id).toBe(id)
  expect(before.pdd.ok).toBe(1)
  expect(before.xp - xpAntes).toBe(5)

  await page.evaluate(() => A.pdd())
  expect(await page.evaluate(() => ({ id: S.L.qs[0].id, end: !!S.L.end }))).toEqual({ id, end: true })
  expect(await page.evaluate(() => U().xp)).toBe(before.xp)
  await page.reload()
  await page.waitForFunction(() => { try { return S.view === 'app' && U() } catch (e) { return false } })
  expect(await page.evaluate(() => U().pdd.id)).toBe(id)
})

test('respuesta incorrecta de pregunta diaria da dos monedas y no quita vidas', async ({ page }) => {
  await abrirPreguntaDelDia(page, 'E2E pregunta diaria error')
  const base = await page.evaluate(() => ({ xp: U().xp, vidas: U().v, respuesta: S.L.qs[0].respuesta }))
  await page.evaluate(respuesta => {
    const otra = S.L.qs[0].opciones.find(o => o.id !== respuesta)
    A.pick(otra.id)
    A.go()
    A.go()
  }, base.respuesta)
  await expect(page.locator('h2')).toContainText('Pregunta del día')
  const final = await page.evaluate(() => ({ xp: U().xp, vidas: U().v, pdd: U().pdd }))
  expect(final.xp - base.xp).toBe(2)
  expect(final.vidas).toBe(base.vidas)
  expect(final.pdd.ok).toBe(0)
})

test('abrir la pregunta diaria anima el cambio de pantalla, pero un repintado no repite la transición', async ({ page }) => {
  await createLocalAccount(page, 'E2E transición diaria')
  await page.evaluate(() => A.pdd())
  await expect(page.locator('#app')).toHaveClass(/rsin/)
  await expect(page.locator('#app')).not.toHaveClass(/rsin/, { timeout: 2000 })
  await page.evaluate(() => render())
  expect(await page.locator('#app').evaluate(el => el.classList.contains('rsin'))).toBe(false)
})

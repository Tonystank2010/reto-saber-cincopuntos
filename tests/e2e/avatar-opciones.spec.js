import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v113 (11-dic): mas formas, colores, ojos, bocas y accesorios en el editor del avatar.
test('editor del avatar: opciones nuevas disponibles y se guardan', async ({ page }) => {
  const errores = []; page.on('pageerror', e => errores.push(e.message))
  await createLocalAccount(page, 'E2E avatar nuevo')
  await page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'perso'; render() })
  const cuenta = async k => { await page.evaluate(k => { const b = document.querySelector(`[data-a="rs37cat"][data-v="${k}"]`); if (b) b.click() }, k); return page.locator(`[data-a="rs37v"][data-v^="${k}:"], [data-a="rs40buy"][data-v^="${k}:"]`).count() }
  expect(await cuenta('f')).toBe(12)
  expect(await cuenta('o')).toBe(7)
  expect(await cuenta('b')).toBe(7)
  expect(await cuenta('a')).toBe(33)
  for (const v of ['f:dino', 'o:5', 'b:6', 'a:26', 'c:#0f766e']) {
    await page.evaluate(v => { const [k] = v.split(':'); const b = document.querySelector(`[data-a="rs37cat"][data-v="${k}"]`); if (b) b.click() }, v)
    await page.locator(`[data-a="rs37v"][data-v="${v}"]`).click()
  }
  expect(await page.evaluate(() => DB.pref.av)).toMatchObject({ f: 'dino', o: 5, b: 6, a: 26, c: '#0f766e' })
  expect(errores).toEqual([])
})

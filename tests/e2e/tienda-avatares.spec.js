import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v103 (11-dic): articulos nuevos en la tienda y avatares vivos en la liga.
test('tienda: los articulos nuevos se compran y se pueden poner en el avatar', async ({ page }) => {
  await createLocalAccount(page, 'E2E tienda')
  await page.evaluate(() => { U().xp = 20000; save(); S.tab = 'tienda'; render() })
  const nuevos = { 'a:15': 'bi', 'a:16': 'or', 'a:17': 'me', 'a:18': 'la', 'a:19': 'ag', 'a:20': 'li', 'a:27': 'an', 'a:28': 'cl', 'a:29': 'gm' }
  for (const k of Object.keys(nuevos)) await page.evaluate((k) => A.rs42buy(k), k)
  await page.evaluate(() => A.rs42buy('c:#7c3aed'))
  const avit = await page.evaluate(() => DB.pref.avit)
  for (const v of Object.values(nuevos)) expect(avit[v]).toBe(1)
  expect(avit['c#7c3aed']).toBe(1)
  // cada articulo se puede poner y dibuja algo distinto
  const dibujos = new Set()
  for (let a = 15; a <= 20; a++) {
    await page.evaluate((a) => A.rs37v('a:' + a), a)
    expect(await page.evaluate(() => DB.pref.av.a)).toBe(a)
    dibujos.add(await page.evaluate(() => RS37.svg(RS37.cfg(), 'neutro')))
  }
  expect(dibujos.size).toBe(6)
  // sin comprar no se puede poner
  await page.evaluate(() => { delete DB.pref.avit.bi; DB.pref.av.a = 0; save() })
  await page.evaluate(() => A.rs37v('a:15'))
  expect(await page.evaluate(() => DB.pref.av.a)).toBe(0)
})

test('liga: cada fila tiene avatar y al tocarlo reacciona', async ({ page }) => {
  await createLocalAccount(page, 'E2E liga avatares')
  await page.evaluate(() => { S.tab = 'liga'; render() })
  const filas = page.locator('.lg')
  const n = await filas.count()
  await expect(page.locator('.lg .rs37lav svg')).toHaveCount(n)
  await expect(page.locator('.lg.me [data-v37m3]')).toHaveCount(0)
  await page.locator('.lg:not(.me) .rs37lav').first().click()
  await expect(page.locator('.rs37bur')).toHaveCount(1)
  await expect(page.locator('.rs37bur')).not.toBeEmpty()
  // el mismo nombre siempre tiene el mismo avatar
  const a1 = await page.evaluate(() => JSON.stringify(RS37.rivalCfg('Aurora')))
  const a2 = await page.evaluate(() => JSON.stringify(RS37.rivalCfg('Aurora')))
  expect(a1).toBe(a2)
})

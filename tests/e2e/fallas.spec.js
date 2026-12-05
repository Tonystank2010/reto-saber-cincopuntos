import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// Simulaciones de fallas (4-dic): el juego debe seguir usable o explicar qué pasó.

const JUEGO = '/juego/Reto-Saber.html'
const enApp = page => page.evaluate(() => { try { return S.view === 'app' } catch (e) { return false } })

test('si el banco de preguntas no carga, avisa y ofrece reintentar', async ({ page }) => {
  let cortar = true
  await page.route('**/banco-rs68.js', route => cortar ? route.fulfill({ status: 404, body: '' }) : route.continue())
  await page.goto(JUEGO)
  const aviso = page.locator('#rs-sin-banco[role="alert"]')
  await expect(aviso).toContainText('No pudimos cargar las preguntas')
  await expect(page.locator('#app')).toHaveCount(0)
  // al volver la red, «Reintentar» abre el juego normal
  cortar = false
  await page.locator('#rs-reintentar').click()
  await expect(page.getByRole('button', { name: 'Crear cuenta', exact: true })).toBeVisible()
  await expect(page.locator('#rs-sin-banco')).toHaveCount(0)
})

test('datos guardados dañados (campos en null o de otro tipo) no rompen el juego', async ({ page }) => {
  const errores = []
  page.on('pageerror', e => errores.push(e.message))
  await createLocalAccount(page, 'E2E datos dañados')
  await page.evaluate(() => { const u = U(); u.done = null; u.xp = 'abc'; u.v = null; u.rev = 'x'; u.cu = 7; save() })
  await page.reload()
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } }, null, { timeout: 15000 })
  for (const tab of ['camino', 'tienda', 'repaso', 'carreras', 'liga', 'perfil']) {
    await page.evaluate(t => { S.tab = t; S.L = null; render() }, tab)
  }
  const u = await page.evaluate(() => { const u = U(); return { done: typeof u.done, xp: u.xp, v: u.v, rev: Array.isArray(u.rev), cu: typeof u.cu } })
  expect(u).toEqual({ done: 'object', xp: 0, v: 5, rev: true, cu: 'object' })
  expect(errores).toEqual([])
})

test('con la nube respondiendo 500 el juego sigue usable en local', async ({ page }) => {
  await page.route(/supabase\.co/, route => route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"error interno"}' }))
  await createLocalAccount(page, 'E2E nube 500')
  expect(await enApp(page)).toBe(true)
  await page.evaluate(() => { S.tab = 'liga'; render() })
  await expect(page.locator('nav')).toBeVisible()
})

test('con el almacenamiento bloqueado la app abre igual', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get () { throw new DOMException('bloqueado', 'SecurityError') } })
  })
  await page.goto(JUEGO)
  await expect(page.getByRole('button', { name: 'Crear cuenta', exact: true })).toBeVisible()
})

test('datos guardados que no son JSON no impiden entrar', async ({ page }) => {
  await page.goto(JUEGO)
  await page.evaluate(() => localStorage.setItem(K, '{esto no es json'))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Crear cuenta', exact: true })).toBeVisible()
})

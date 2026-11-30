import { test, expect } from '@playwright/test'

async function waitForServiceWorkerControl(page) {
  await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) throw new Error('Service workers no disponibles')
    const registration = await navigator.serviceWorker.ready
    if (!registration.active) throw new Error('Service worker sin worker activo')
  })
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 })
  return page.evaluate(() => navigator.serviceWorker.controller.scriptURL)
}

async function waitForGame(page) {
  await expect(page).toHaveTitle(/Reto Saber/)
  await page.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#app > *'))
}

test('el juego se recupera offline y conserva los datos locales al volver online', async ({ page }) => {
  await page.goto('/juego/Reto-Saber.html')
  await waitForGame(page)

  await page.click('button:has-text("Crear cuenta")')
  await page.fill('#nm', 'Offline E2E')
  await page.fill('#em', 'offline@reto.test')
  await page.fill('#pw', 'Clave123')
  await page.check('#cn')
  await page.click('button[data-a="new"]')
  await page.waitForFunction(() => S.view === 'app', null, { timeout: 15000 })

  await page.evaluate(() => {
    U().xp = 125
    U().wxp = 25
    save()
  })
  const expected = await page.evaluate(() => ({
    current: DB.cur,
    name: U().name,
    xp: U().xp,
    weeklyXp: U().wxp
  }))

  expect(new URL(await waitForServiceWorkerControl(page)).pathname).toBe('/sw.js')
  await page.context().setOffline(true)
  const offlineResponse = await page.reload({ waitUntil: 'domcontentloaded' })
  expect(offlineResponse).not.toBeNull()
  expect(offlineResponse.fromServiceWorker()).toBe(true)
  await waitForGame(page)
  await expect.poll(() => page.evaluate(() => ({
    current: DB.cur,
    name: U().name,
    xp: U().xp,
    weeklyXp: U().wxp
  }))).toEqual(expected)

  await page.context().setOffline(false)
  const connectivity = await page.evaluate(async () => {
    const response = await fetch('/__offline-connectivity-probe__?t=' + Date.now(), { cache: 'no-store' })
    return { status: response.status, body: await response.text() }
  })
  expect(connectivity).toEqual({ status: 404, body: 'No encontrado' })
  await expect.poll(() => page.evaluate(() => ({
    current: DB.cur,
    name: U().name,
    xp: U().xp,
    weeklyXp: U().wxp
  }))).toEqual(expected)
})

test('espera readiness y control si la respuesta del service worker tarda', async ({ page }) => {
  await page.addInitScript(() => {
    const sw = navigator.serviceWorker
    const register = sw.register.bind(sw)
    Object.defineProperty(sw, 'register', {
      configurable: true,
      value: async (...args) => {
        window.__swRegistrationRequested = true
        await new Promise(resolve => setTimeout(resolve, 1000))
        return register(...args)
      }
    })
  })

  await page.goto('/juego/Reto-Saber.html')
  await waitForGame(page)
  await expect.poll(() => page.evaluate(() => window.__swRegistrationRequested)).toBe(true)
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull()

  expect(new URL(await waitForServiceWorkerControl(page)).pathname).toBe('/sw.js')
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
})

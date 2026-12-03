import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

test('las ligas cargan con bots y sin errores de consola cuando no hay Supabase', async ({ page }) => {
  const errores = []
  const solicitudesSupabase = []

  page.on('console', mensaje => {
    if (mensaje.type() === 'error') errores.push(mensaje.text())
  })
  page.on('pageerror', error => errores.push(error.message))
  await page.route('https://**.supabase.co/**', ruta => {
    solicitudesSupabase.push(ruta.request().url())
    return ruta.abort()
  })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'RS_NUBE', {
      configurable: false,
      get: () => ({}),
      set: () => {}
    })
  })

  await page.goto('/juego/Reto-Saber.html')
  await page.click('button:has-text("Crear cuenta")')
  await page.fill('#nm', 'E2E ligas')
  await page.fill('#em', 'e2e-ligas@reto.test')
  await page.fill('#pw', 'Clave123')
  await page.check('#cn')
  await page.click('button[data-a="new"]')
  await page.waitForFunction(() => {
    try { return S.view === 'app' } catch (e) { return false }
  }, null, { timeout: 15000 })

  const saltar = page.locator('button[data-a="rs52skip"]')
  try {
    await saltar.waitFor({ state: 'visible', timeout: 5000 })
  } catch (error) {
    if (error.name !== 'TimeoutError') throw error
  }
  if (await saltar.isVisible()) await saltar.click()

  await page.locator('nav button[data-a="tab"][data-v="liga"]').click()
  await expect(page.locator('main .card').filter({ hasText: 'Los 3 primeros suben' })).toBeVisible()
  await expect(page.locator('.lg').filter({ hasText: 'Luna_88' })).toBeVisible()
  await expect(page.locator('.lg').filter({ hasText: 'E2E ligas (tú)' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(solicitudesSupabase).toEqual([])
  expect(errores).toEqual([])
})

test('las ligas muestran práctica cuando falla la lectura de la nube', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'RS_NUBE', {
      configurable: true,
      get: () => ({}),
      set: () => {}
    })
  })

  await page.goto('/juego/Reto-Saber.html')
  await page.click('button:has-text("Crear cuenta")')
  await page.fill('#nm', 'E2E liga sin conexión')
  await page.fill('#em', 'e2e-liga-offline@reto.test')
  await page.fill('#pw', 'Clave123')
  await page.check('#cn')
  await page.click('button[data-a="new"]')
  await page.waitForFunction(() => {
    try { return S.view === 'app' } catch (e) { return false }
  }, null, { timeout: 15000 })

  const saltar = page.locator('button[data-a="rs52skip"]')
  try {
    await saltar.waitFor({ state: 'visible', timeout: 5000 })
  } catch (error) {
    if (error.name !== 'TimeoutError') throw error
  }
  if (await saltar.isVisible()) await saltar.click()

  await page.locator('nav button[data-a="tab"][data-v="liga"]').click()
  await page.evaluate(() => {
    Object.defineProperty(window, 'RS_NUBE', {
      configurable: true,
      value: { url: 'https://ligas.test', clave: 'test-key' }
    })
    window.supabase = {
      createClient: () => ({
        from: () => ({
          select: () => ({
            limit: () => Promise.resolve({ data: null, error: new Error('offline') })
          })
        })
      })
    }
    window.RS41.traerNube(true)
  })

  await expect(page.locator('main [data-rs41aviso]'))
    .toHaveText('Liga sin conexión, mostrando práctica')
  await expect(page.locator('.lg').filter({ hasText: 'Luna_88' })).toBeVisible()
  await expect(page.locator('.lg').filter({ hasText: 'E2E liga sin conexión (tú)' })).toBeVisible()
})

test('la liga muestra personas de nube con XP semanal real y sin duplicar cuentas locales', async ({ page }) => {
  const llamadasRpc = []
  const solicitudesNubeLocal = []
  const solicitudesNubeReal = []
  let filasNube = []

  page.on('request', request => {
    const url = new URL(request.url())
    if (url.hostname.endsWith('.supabase.co')) solicitudesNubeReal.push(request.url())
  })
  await page.route('http://localhost:4173/__e2e-supabase/**', async ruta => {
    const url = new URL(ruta.request().url())
    solicitudesNubeLocal.push(ruta.request().url())
    if (url.pathname.endsWith('/rest/v1/rpc/rs_liga')) {
      llamadasRpc.push(ruta.request().url())
      await ruta.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(filasNube)
      })
      return
    }
    await ruta.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'E2E: nube simulada' })
    })
  })
  await page.addInitScript(() => {
    window.__e2eRSNube = { url: '', clave: '' }
    const api = {
      createClient: url => ({
        rpc: nombre => ({
          limit: limite => fetch(`${url}/rest/v1/rpc/${nombre}?limit=${limite}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{}'
          }).then(async respuesta => {
            const data = await respuesta.json()
            return respuesta.ok ? { data, error: null } : { data: null, error: data }
          })
        })
      })
    }
    Object.defineProperty(window, 'RS_NUBE', {
      configurable: false,
      get: () => window.__e2eRSNube,
      set: () => {}
    })
    Object.defineProperty(window, 'supabase', {
      configurable: false,
      get: () => api,
      set: () => {}
    })
  })

  await createLocalAccount(page, 'E2E liga nube')
  const cuentaLocal = await page.evaluate(() => {
    const usuario = U()
    const nombre = 'Coincidencia E2E'
    DB.users['e2e-cuenta-local-duplicada'] = {
      ...usuario,
      name: nombre,
      wxp: 999,
      wk: usuario.wk,
      liga: usuario.liga
    }
    save()
    window.__e2eRSNube.url = 'http://localhost:4173/__e2e-supabase'
    window.__e2eRSNube.clave = 'e2e-only-key'
    return { wk: usuario.wk, liga: usuario.liga }
  })
  filasNube = [{
    nombre: 'Coincidencia E2E',
    liga: cuentaLocal.liga,
    wk: cuentaLocal.wk,
    wxp: 73,
    xp: 9000,
    ok: 12,
    tot: 15
  }]

  await page.locator('nav button[data-a="tab"][data-v="liga"]').click()

  await expect.poll(() => llamadasRpc.length).toBe(1)
  await expect.poll(() => page.evaluate(() => RS41.estado().rem)).toBe(1)
  const filaCompartida = page.locator('.lg').filter({ hasText: 'Coincidencia E2E' })
  await expect(filaCompartida).toHaveCount(1)
  await expect(filaCompartida).toContainText('Coincidencia E2E · nube')
  await expect(filaCompartida).toContainText('73 XP')
  expect(await filaCompartida.textContent()).not.toContain('9000 XP')
  expect(solicitudesNubeLocal).toHaveLength(1)
  expect(new URL(solicitudesNubeLocal[0]).origin).toBe('http://localhost:4173')
  expect(new URL(llamadasRpc[0]).pathname).toBe('/__e2e-supabase/rest/v1/rpc/rs_liga')
  expect(solicitudesNubeReal).toEqual([])
})

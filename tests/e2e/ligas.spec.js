import { test, expect } from '@playwright/test'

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

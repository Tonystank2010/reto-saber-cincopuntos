import { test, expect } from '@playwright/test'

// v99: prueba de vulnerabilidad dinamica. Un nombre de usuario con HTML/JS no debe
// ejecutarse en ninguna pantalla (inyeccion XSS), ni en el juego ni en la demo.
const CARGA = '<img src=x onerror="window.__xss=1">"\'><svg onload="window.__xss=2">'

for (const ruta of ['/juego/Reto-Saber.html', '/juego/demo.html']) {
  test(`el nombre con HTML no se ejecuta (${ruta})`, async ({ page }) => {
    await page.route('**/*.supabase.co/**', route => {
      if (route.request().url().includes('/rest/v1/demo_control')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[{"activa":true,"vence":"2099-12-31","lecciones":3,"mensaje":null}]' })
      }
      return route.abort()
    })
    const errores = []
    page.on('pageerror', e => errores.push(e.message))
    await page.goto(ruta)
    await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
    await page.locator('#nm').fill(CARGA)
    await page.locator('#em').fill('xss@reto.test')
    await page.locator('#pw').fill('Clave123')
    await page.locator('#cn').check()
    await page.locator('button[data-a="new"]').click()
    await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } })
    const saltar = page.locator('button[data-a="rs52skip"]')
    try { await saltar.waitFor({ state: 'visible', timeout: 4000 }) } catch (e) { if (e.name !== 'TimeoutError') throw e }
    if (await saltar.isVisible()) await saltar.click()

    // Recorre las pestanas donde aparece el nombre.
    for (const [tab, ptab] of [['camino'], ['liga'], ['perfil', 'prog'], ['perfil', 'perso'], ['perfil', 'ajus']]) {
      await page.evaluate(([t, p]) => { S.tab = t; if (p) S.ptab = p; render() }, [tab, ptab])
      await page.waitForTimeout(150)
    }
    expect(await page.evaluate(() => window.__xss)).toBeUndefined()
    expect(await page.locator('#app img[src="x"], #app svg[onload]').count()).toBe(0)
    expect(errores).toEqual([])
  })
}

test('las cabeceras de seguridad llegan con el juego y la demo', async ({ request }) => {
  for (const ruta of ['/juego/Reto-Saber.html', '/juego/demo.html']) {
    const r = await request.get(ruta)
    expect(r.status()).toBe(200)
    const csp = r.headers()['content-security-policy'] || ''
    expect(csp).toContain("object-src 'none'")
    expect(csp).not.toContain('unsafe-eval')
  }
  // El servidor no deja leer archivos fuera de public/.
  const fuera = await request.get('/..%2Fpackage.json')
  expect([403, 404]).toContain(fuera.status())
})

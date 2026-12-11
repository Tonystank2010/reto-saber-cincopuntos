// v68: pruebas E2E del flujo real (navegador Chromium de verdad, sin stubs).
// Sirve public/ (el mismo artefacto que publica Vercel) con tools/servidor-e2e.cjs
// imitando las reescrituras de vercel.json, y recorre:
//   1) landing publica en la raiz
//   2) registro, mapa serpenteante y leccion completa con atajos de teclado
import { test, expect } from '@playwright/test'
import { registrar } from './local-account.js'

test('la landing publica carga en la raiz y enlaza al juego', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/Reto 5aber/)
  await expect(page.locator('h1')).toContainText('Prepárate para las pruebas oficiales')
  const cta = page.locator('a.btn-play', { hasText: 'Jugar ahora' }).first()
  const href = await cta.getAttribute('href')
  expect(new URL(href, page.url()).pathname).toBe('/juego/Reto-Saber.html')
  await expect(page.locator('.area h3')).toHaveText(['Saber 11', 'Saber Pro y TyT'])
  await expect(page.locator('a[href="#"]')).toHaveCount(0)
})

test('registro, leccion completa y XP local persiste tras recargar', async ({ page }) => {
  await page.goto('/juego/Reto-Saber.html')

  // registro local (sin nube): cambiar a la pestana Crear cuenta y registrar
  await page.click('button:has-text("Crear cuenta")')
  await registrar(page, 'E2E', 'e2e@reto.test')
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } }, null, { timeout: 15000 })

  // saltar el tutorial interactivo (v52) con su boton Saltar: marca tuto=1
  // y evita que el overlay vuelva a bloquear los clics del mapa
  const saltar = page.locator('button[data-a="rs52skip"]')
  try { await saltar.waitFor({ state: 'visible', timeout: 5000 }); await saltar.click() } catch {}
  // el asistente de configuracion (Mi examen / Paso 1 de 3) ya solo aparece
  // en escritorio: en movil (este viewport) no debe existir
  const omitir = page.locator('button[data-a="onk"]')
  try { await omitir.first().waitFor({ state: 'visible', timeout: 1500 }); await omitir.first().click() } catch {}
  await expect(omitir).toHaveCount(0)
  await page.waitForSelector('nav')

  // camino: entrar al area, verificar el mapa didactico (siempre visible) y
  // abrir la pestana desplegable de etapas
  // v90: ya no hay botones de area arriba; las areas se eligen en el mapa de
  // retos. Una cuenta nueva entra directo a un area: volver al mapa primero.
  const volver = page.locator('button[data-a="back"]')
  if (await volver.count()) await volver.first().click()
  await expect(page.locator('.rs77mapa button[data-a="area"]')).toHaveCount(5)
  await page.click('.rs77mapa button[data-a="area"]:not([data-v=""])')
  await page.waitForSelector('.path')
  expect(await page.locator('.cnx').count()).toBeGreaterThan(0)
  await page.click('button[data-a="etapas"]')
  await page.waitForSelector('.rs88pg')
  await expect(page.locator('.rs88et')).toContainText('ETAPA')
  await expect(page.locator('.rs67rg')).toBeVisible()
  await expect(page.locator('.rs67rg text')).toContainText('%')
  await expect(page.locator('.node.rs67h')).toHaveCount(1)
  await expect(page.locator('.node.rs67h .dot')).not.toBeDisabled()

  // entrar a la leccion de hoy: pantalla previa "Antes de empezar" y luego
  // responderla entera con el teclado (1-4 y Enter)
  await page.click('.node.rs67h .dot')
  const ini = page.locator('button[data-a="ini"]')
  try { await ini.first().waitFor({ state: 'visible', timeout: 5000 }); await ini.first().click() } catch {}
  for (let i = 0; i < 24; i++) {
    const go = page.locator('button[data-a="go"]')
    try { await go.first().waitFor({ state: 'visible', timeout: 8000 }) } catch {}
    if ((await go.count()) === 0) break
    const etiqueta = (await go.first().textContent()) || ''
    if (etiqueta.includes('Comprobar')) {
      // responder la opcion correcta (la leccion exige 3 de 5 aciertos);
      // respuesta es una letra (A-D) y los atajos son las teclas 1 a 4
      const resp = await page.evaluate(() => S.L.qs[S.L.i].respuesta)
      await page.keyboard.press(String(resp.charCodeAt(0) - 64))
      await page.waitForTimeout(120)
      await expect(page.locator('button.opt.sel')).toHaveCount(1)
    }
    await go.first().click()
    await page.waitForTimeout(200)
  }
  // pantalla final: continuar para volver al camino
  const fin = page.locator('button[data-a="home"]')
  if ((await fin.count()) > 0) await fin.first().click()

  // al terminar, la vista vuelve al camino: la leccion 1 queda superada
  // (el check se pinta como SVG en runtime) y la 2 pasa a ser la de hoy
  await page.waitForSelector('.path', { timeout: 8000 })
  const progreso = await page.evaluate(() => {
    const u = U()
    return Object.keys(u.done || {}).filter(k => k.indexOf('|L|0', k.length - 5) !== -1).length
  })
  expect(progreso).toBe(1)
  const primera = page.locator('.dot').first()
  await expect(primera).toBeEnabled()
  await expect(primera).not.toHaveClass(/lk/)
  await expect(primera).not.toHaveClass(/hoy/)
  await expect(page.locator('.node.rs67h .dot')).toHaveAttribute('data-v', /\|0\|1$/)

  const xpGuardado = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem(K))
    return db.users[db.cur].xp
  })
  expect(xpGuardado).toBeGreaterThan(0)

  await page.reload()
  await page.waitForFunction(() => { try { return S.view === 'app' && U() } catch (e) { return false } }, null, { timeout: 15000 })
  const xpTrasRecargar = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem(K))
    return db.users[db.cur].xp
  })
  expect(xpTrasRecargar).toBe(xpGuardado)
})

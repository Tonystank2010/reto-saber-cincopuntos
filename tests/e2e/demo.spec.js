import { test, expect } from '@playwright/test'
import { registrar } from './local-account.js'

// v99: la demostracion (public/juego/demo.html) se abre o se cierra segun el interruptor
// public.demo_control de Supabase. Aqui el interruptor siempre se simula: ninguna prueba
// llega a Supabase.
const DEMO = '/juego/demo.html'
// El service worker haria las peticiones por fuera de page.route: se bloquea en estas pruebas.
test.use({ serviceWorkers: 'block' })
const fila = (extra = {}) => [{ activa: true, vence: '2099-12-31', lecciones: 3, mensaje: null, ...extra }]

async function interruptor (page, respuesta) {
  await page.route('**/*.supabase.co/**', route => {
    if (!route.request().url().includes('/rest/v1/demo_control')) return route.abort()
    if (respuesta === 'sin-red') return route.abort('internetdisconnected')
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(respuesta) })
  })
}

async function crearCuenta (page) {
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await registrar(page, 'Visitante', 'visitante@reto.test')
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } })
  const saltar = page.locator('button[data-a="rs52skip"]')
  try { await saltar.waitFor({ state: 'visible', timeout: 4000 }) } catch (e) { if (e.name !== 'TimeoutError') throw e }
  if (await saltar.isVisible()) await saltar.click()
}

test('demo activa: muestra la marca, limita lecciones y funciones, y guarda aparte', async ({ page }) => {
  await interruptor(page, fila())
  await page.goto(DEMO)
  // Las 3 lecciones salen del interruptor y la fecha del tope fijo del archivo (31 de marzo de 2027),
  // que es anterior al vencimiento simulado.
  await expect(page.locator('#rsdemo-marca')).toHaveText('Demostración · 3 lecciones por área · hasta el 31 de marzo de 2027')
  await expect(page.locator('#rsdemo-cierre')).toHaveCount(0)
  await crearCuenta(page)
  // Sin nube no hay correo por confirmar (antes salia "Te enviamos un enlace a undefined").
  await expect(page.locator('#rs100ver')).toHaveCount(0)

  // Una leccion fuera del limite no se abre.
  await page.evaluate(() => {
    const b = document.createElement('button')
    b.setAttribute('data-a', 'les'); b.setAttribute('data-v', 'Matemáticas|0|3'); b.id = 'fuera'
    document.getElementById('app').appendChild(b)
  })
  await page.locator('#fuera').dispatchEvent('click')
  await expect(page.locator('#rsdemo-aviso')).toContainText('primeras 3 lecciones')
  expect(await page.evaluate(() => S.L)).toBeNull()

  // Funciones fuera de la demo (duelo, simulacro, ficha, nube, avisos).
  for (const a of ['duel', 'sim', 'ficha', 'pushon']) {
    await page.evaluate(a => {
      const b = document.createElement('button'); b.setAttribute('data-a', a); b.id = 'f-' + a
      document.getElementById('app').appendChild(b)
    }, a)
    await page.locator('#f-' + a).dispatchEvent('click')
    await expect(page.locator('#rsdemo-aviso')).toHaveText('Esta función no está en la demostración.')
  }

  // Todo lo guardado lleva el prefijo de la demo; nada se mezcla con el juego real.
  const claves = await page.evaluate(() => Object.keys(localStorage))
  expect(claves.length).toBeGreaterThan(0)
  for (const k of claves) expect(k.startsWith('retosaberdemo.')).toBe(true)
  // Sin nube: la demo no crea cuentas reales.
  expect(await page.evaluate(() => window.RS_NUBE.url)).toBe('')
})

test('demo apagada: cierra la app con el mensaje de la duena', async ({ page }) => {
  await interruptor(page, fila({ activa: false, mensaje: 'Volvemos el lunes.' }))
  await page.goto(DEMO)
  const cierre = page.locator('#rsdemo-cierre')
  await expect(cierre).toHaveAttribute('data-rsdemo', 'apagada')
  await expect(cierre).toContainText('Demostración no disponible')
  await expect(cierre).toContainText('Volvemos el lunes.')
  expect(await page.evaluate(() => document.getElementById('app').inert)).toBe(true)
})

test('demo vencida o sin fila: se cierra', async ({ page }) => {
  await interruptor(page, fila({ vence: '2020-01-01' }))
  await page.goto(DEMO)
  await expect(page.locator('#rsdemo-cierre')).toHaveAttribute('data-rsdemo', 'vencida')

  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.evaluate(() => localStorage.clear())
  await interruptor(page, [])
  await page.reload()
  await expect(page.locator('#rsdemo-cierre')).toHaveAttribute('data-rsdemo', 'apagada')
})

test('sin internet la primera vez pide conexion; al reintentar con red se abre', async ({ page }) => {
  await interruptor(page, 'sin-red')
  await page.goto(DEMO)
  const cierre = page.locator('#rsdemo-cierre')
  await expect(cierre).toHaveAttribute('data-rsdemo', 'sin-verificar')

  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await interruptor(page, fila())
  await page.locator('[data-rsdemo="reintentar"]').click()
  await expect(cierre).toHaveCount(0)

  // Con la respuesta guardada, la demo abre aunque se pierda la conexion.
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await interruptor(page, 'sin-red')
  await page.reload()
  await expect(page.locator('#rsdemo-marca')).toContainText('3 lecciones por área')
  await expect(page.locator('#rsdemo-cierre')).toHaveCount(0)
})

test('el interruptor no puede subir el limite de lecciones por encima del archivo', async ({ page }) => {
  await interruptor(page, fila({ lecciones: 50 }))
  await page.goto(DEMO)
  await expect(page.locator('#rsdemo-marca')).toContainText('5 lecciones por área')
})

test('en la demo solo hay lecciones: los cuentos quedan bloqueados', async ({ page }) => {
  await interruptor(page, fila())
  await page.goto(DEMO)
  await crearCuenta(page)

  // Los cuentos estan en el mapa de Lectura Critica: se ven atenuados y no abren.
  // v102: el cuento aparece tras la lección 3; se marcan superadas para que se vea en el mapa
  await page.evaluate(() => { const u = U(); for (let i = 0; i < 3; i++) u.done['Lectura Crítica|L|' + i] = 2; S.tab = 'camino'; S.area = 'Lectura Crítica'; render() })
  const cuento = page.locator('#app [data-a="ro"]').first()
  await expect(cuento).toHaveAttribute('aria-disabled', 'true')
  await cuento.dispatchEvent('click')
  await expect(page.locator('#rsdemo-aviso')).toContainText('solo están las lecciones')
  expect(await page.evaluate(() => S.R || null)).toBeNull()

  // Si se fuerza la pestana Cuentos, vuelve al Camino.
  await page.evaluate(() => { S.tab = 'cuentos'; render() })
  await expect.poll(() => page.evaluate(() => S.tab)).toBe('camino')

  // Ni abriendo el lector directamente.
  await page.evaluate(() => { S.R = { e: 0, t: {}, c: 0, i: -1, l: 'es' }; render() })
  await expect.poll(() => page.evaluate(() => S.R || null)).toBeNull()

  // Las lecciones siguen abriendo.
  const leccion = page.locator('#app [data-a="les"]:not([disabled]):not([aria-disabled])').first()
  await leccion.click()
  await expect.poll(() => page.evaluate(() => S.L && S.L.kind)).toBe('les')
})

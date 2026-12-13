// 13-dic: regresion visual de las pantallas clave.
// Donde se guardan las capturas: tests/e2e/__capturas__/<sistema>/<nombre>.png.
// Una carpeta por sistema (win32, linux, darwin) porque las fuentes y el
// antialias dibujan distinto en cada uno: comparar Windows contra Linux da
// fallos falsos. Cada sistema se compara solo con sus propias capturas.
// Si el sistema todavia no tiene captura, la prueba la crea y pasa (primera
// corrida = linea base). Asi una maquina nueva no rompe la prueba.
// No se capturan pantallas con contenido al azar (por ejemplo la pregunta de
// una leccion): cambian en cada corrida y no sirven para comparar.
import { test, expect } from '@playwright/test'
import fs from 'fs'
import path from 'path'
import { createLocalAccount } from './local-account.js'

async function captura (page, testInfo, nombre) {
  // Animaciones y transiciones apagadas: a medio camino cambian los pixeles.
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' }).catch(() => {})
  await page.evaluate(() => document.fonts && document.fonts.ready)

  const ruta = testInfo.snapshotPath(nombre + '.png')
  if (!fs.existsSync(ruta)) {
    fs.mkdirSync(path.dirname(ruta), { recursive: true })
    await page.screenshot({ path: ruta })
    testInfo.annotations.push({ type: 'captura nueva', description: `${nombre}: ${ruta}` })
    console.log(`captura nueva (${process.platform}): ${nombre} -> ${ruta}`)
    return
  }
  await expect(page).toHaveScreenshot(nombre + '.png', { maxDiffPixelRatio: 0.01 })
}

test('visual: capturas de las pantallas clave', async ({ page }, testInfo) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  await page.locator('a.btn-play').first().waitFor()
  await captura(page, testInfo, 'inicio')

  await page.goto('/juego/Reto-Saber.html')
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).waitFor()
  await captura(page, testInfo, 'registro')

  await createLocalAccount(page, 'E2E visual')
  const volver = page.locator('button[data-a="back"]')
  if (await volver.count()) await volver.first().click()
  await page.locator('.rs77mapa button[data-a="area"]:not([data-v=""])').first().waitFor()
  await captura(page, testInfo, 'mapa')

  await page.evaluate(() => { S.L = null; S.tab = 'perfil'; render() })
  await page.locator('nav button.on[data-a="tab"][data-v="perfil"]').waitFor()
  await captura(page, testInfo, 'perfil')
})

import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

const AREAS = {
  'Saber 11': ['Lectura Crítica', 'Matemáticas', 'Sociales y Ciudadanas', 'Ciencias Naturales', 'Inglés'],
  'Saber TyT': ['Lectura Crítica', 'Razonamiento Cuantitativo', 'Competencias Ciudadanas', 'Comunicación Escrita', 'Inglés'],
  'Saber Pro': ['Lectura Crítica', 'Razonamiento Cuantitativo', 'Competencias Ciudadanas', 'Comunicación Escrita', 'Inglés']
}

async function descargar(page, examen) {
  const [descarga] = await Promise.all([
    page.waitForEvent('download'),
    page.locator(`[data-ficha="1"] button[data-a="ficha"][data-v="${examen}"]`).click()
  ])
  const ficha = await page.evaluate(() => window.RS_FICHA)
  return { nombre: descarga.suggestedFilename(), ficha }
}

// v102: el examen se elige al registrarse y la ficha solo ofrece ese examen.
test('la ficha imprimible es del examen elegido al registrarse y trae 4 preguntas al azar por área', async ({ page }) => {
  await createLocalAccount(page, 'E2E ficha examen')
  await page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'ajus'; render() })
  const tarjeta = page.locator('[data-ficha="1"]')
  await expect(tarjeta).toContainText('Ficha de Saber 11.')
  await expect(tarjeta.locator('button[data-a="ficha"]')).toHaveCount(1)

  const examen = 'Saber 11'
  const { nombre, ficha } = await descargar(page, examen)
  expect(nombre).toContain('ficha-saber-11')
  expect(ficha.examen).toBe(examen)
  expect(ficha.ids).toHaveLength(20)
  expect(new Set(ficha.ids).size).toBe(20)
  for (const area of AREAS[examen]) expect(ficha.areas.filter(a => a === area)).toHaveLength(4)

  const uno = (await descargar(page, examen)).ficha.ids
  const dos = (await descargar(page, examen)).ficha.ids
  expect(uno.join()).not.toBe(dos.join())
  expect(await page.evaluate(() => S.exam)).toBe('Saber 11')
})

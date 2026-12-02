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

test('la ficha imprimible pregunta el examen y trae 4 preguntas al azar por área', async ({ page }) => {
  await createLocalAccount(page, 'E2E ficha examen')
  await page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'ajus'; render() })
  const tarjeta = page.locator('[data-ficha="1"]')
  await expect(tarjeta).toContainText('¿De qué examen quieres la ficha?')

  for (const examen of Object.keys(AREAS)) {
    const { nombre, ficha } = await descargar(page, examen)
    expect(nombre).toContain('ficha-' + examen.toLowerCase().replace(/\s+/g, '-'))
    expect(ficha.examen).toBe(examen)
    expect(ficha.ids).toHaveLength(20)
    expect(new Set(ficha.ids).size).toBe(20)
    for (const area of AREAS[examen]) expect(ficha.areas.filter(a => a === area)).toHaveLength(4)
  }

  const uno = (await descargar(page, 'Saber Pro')).ficha.ids
  const dos = (await descargar(page, 'Saber Pro')).ficha.ids
  expect(uno.join()).not.toBe(dos.join())
  // la ficha no cambia el examen que el estudiante tiene elegido en el juego
  expect(await page.evaluate(() => S.exam)).toBe('Saber 11')
})

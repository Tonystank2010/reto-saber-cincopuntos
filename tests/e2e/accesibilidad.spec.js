// 3-dic: auditoria de accesibilidad con axe-core (WCAG 2.1 A y AA) en inicio, una leccion y Perfil.
// Falla si aparece alguna infraccion seria o critica. Informe: docs/ACCESIBILIDAD.md
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { createLocalAccount } from './local-account.js'

const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function graves(page, nombre) {
  // esperar a que terminen las animaciones de entrada (si no, axe mide colores a medio aparecer)
  await page.waitForTimeout(900)
  await page.evaluate(() => Promise.all(document.getAnimations().filter(a => { const t = a.effect && a.effect.getComputedTiming(); return t && Number.isFinite(t.endTime) }).map(a => a.finished.catch(() => {}))))
  const r = await new AxeBuilder({ page }).withTags(ETIQUETAS).analyze()
  const g = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
  return g.map(v => `${nombre}: ${v.id} (${v.impact}) en ${v.nodes.length} elemento(s): ${v.nodes.slice(0, 3).map(x => x.target.join(' ')).join(' | ')}`)
}

test('accesibilidad: inicio, una leccion y Perfil sin infracciones serias ni criticas', async ({ page }) => {
  const fallos = []
  await page.goto('/')
  fallos.push(...await graves(page, 'inicio'))
  await page.goto('/juego/Reto-Saber.html')
  fallos.push(...await graves(page, 'entrada del juego'))

  await createLocalAccount(page, 'E2E accesible')
  const volver = page.locator('button[data-a="back"]')
  if (await volver.count()) await volver.first().click()
  await page.click('.rs77mapa button[data-a="area"]:not([data-v=""])')
  await page.click('.node.rs67h .dot')
  const ini = page.locator('button[data-a="ini"]')
  try { await ini.first().waitFor({ state: 'visible', timeout: 5000 }); await ini.first().click() } catch {}
  await page.locator('button.opt').first().waitFor()
  fallos.push(...await graves(page, 'leccion'))

  await page.evaluate(() => { S.L = null; S.tab = 'perfil'; render() })
  await page.locator('nav button.on[data-a="tab"][data-v="perfil"]').waitFor()
  fallos.push(...await graves(page, 'perfil'))

  expect(fallos).toEqual([])
})

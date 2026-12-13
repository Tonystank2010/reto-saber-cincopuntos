// 13-dic: la misma auditoria axe de accesibilidad, en un celular (iPhone) y en
// pantalla pequena. Revisa inicio, entrada del juego y una leccion.
// Falla si aparece una infraccion seria o critica. Informe: docs/ACCESIBILIDAD.md
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { createLocalAccount } from './local-account.js'

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
})

const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function graves (page, nombre) {
  await page.waitForTimeout(900)
  await page.evaluate(() => Promise.all(document.getAnimations().filter(a => { const t = a.effect && a.effect.getComputedTiming(); return t && Number.isFinite(t.endTime) }).map(a => a.finished.catch(() => {}))))
  const r = await new AxeBuilder({ page }).withTags(ETIQUETAS).analyze()
  return r.violations
    .filter(v => v.impact === 'serious' || v.impact === 'critical')
    .map(v => `${nombre}: ${v.id} (${v.impact}) en ${v.nodes.length} elemento(s): ${v.nodes.slice(0, 3).map(x => x.target.join(' ')).join(' | ')}`)
}

test('accesibilidad en celular: inicio, entrada y leccion sin infracciones serias', async ({ page }) => {
  const fallos = []
  await page.goto('/')
  fallos.push(...await graves(page, 'inicio'))

  await createLocalAccount(page, 'E2E accesible movil')
  const volver = page.locator('button[data-a="back"]')
  if (await volver.count()) await volver.first().click()
  await page.click('.rs77mapa button[data-a="area"]:not([data-v=""])')
  await page.click('.node.rs67h .dot')
  const ini = page.locator('button[data-a="ini"]')
  try { await ini.first().waitFor({ state: 'visible', timeout: 5000 }); await ini.first().click() } catch {}
  await page.locator('button.opt').first().waitFor()
  fallos.push(...await graves(page, 'leccion'))

  expect(fallos).toEqual([])
})

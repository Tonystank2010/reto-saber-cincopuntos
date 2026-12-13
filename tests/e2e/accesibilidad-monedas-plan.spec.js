// 13-dic (tarea G3 del tablero): axe en las tarjetas «Comprar monedas» y «Mi plan».
// Antes la revisión era una lista de consejos sin medir; ahora se mide de verdad.
// Falla solo con infracciones serias o críticas (WCAG 2.1 A y AA). El informe con
// lo medido está en docs/calidad/REVISION-ACCESIBILIDAD-MONEDAS-PLAN-G3.md.
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { createLocalAccount } from './local-account.js'

const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function revisar (page, selector, nombre) {
  // esperar a que terminen las animaciones de entrada (si no, axe mide colores a medio aparecer)
  await page.waitForTimeout(700)
  await page.evaluate(() => Promise.all(document.getAnimations().filter(a => {
    const t = a.effect && a.effect.getComputedTiming()
    return t && Number.isFinite(t.endTime)
  }).map(a => a.finished.catch(() => {}))))
  const b = new AxeBuilder({ page }).withTags(ETIQUETAS)
  const r = await (selector === 'body' ? b : b.include(selector)).analyze()
  const cuenta = r.passes.length + r.violations.length + r.incomplete.length + r.inapplicable.length
  console.log(`${nombre}: ${cuenta} reglas revisadas, ${r.violations.length} con fallo`)
  for (const v of r.violations) {
    console.log(`  ${v.impact} ${v.id} (${v.nodes.length} elemento(s)): ${v.help}`)
    console.log(`    ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`)
  }
  return r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
}

// Lo que axe no mide solo: area tactil de 44 px y foco visible. Se miden aqui y
// se anotan en el informe.
async function medir (page, selector, nombre) {
  const datos = await page.evaluate(sel => {
    const caja = document.querySelector(sel)
    const items = [...caja.querySelectorAll('button, a, input, summary, [role="button"]')]
      .filter(e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 })
    const chicos = items.map(e => {
      const q = e.getBoundingClientRect()
      return { texto: (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 40), w: Math.round(q.width), h: Math.round(q.height) }
    }).filter(x => x.w < 44 || x.h < 44)
    const vivos = caja.querySelectorAll('[aria-live], [role="status"], [role="alert"]').length
    return { items: items.length, chicos, vivos }
  }, selector)

  // Foco: se compara el estilo del control con foco de teclado contra el mismo sin foco.
  // Focus por script no cuenta: el CSS usa :focus-visible, que solo responde al teclado.
  const marca = () => page.evaluate(sel => {
    const caja = document.querySelector(sel)
    return [...caja.querySelectorAll('button, a, input, summary, [role="button"]')]
      .filter(e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 })
      .slice(0, 8)
      .map((e, i) => { const s = getComputedStyle(e); return { i, outline: s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor, sombra: s.boxShadow, fondo: s.backgroundColor } })
  }, selector)
  const sinFoco = await marca()
  const foco = []
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab')
    const a = await page.evaluate(sel => {
      const e = document.activeElement
      if (!e || !e.closest(sel)) return null
      const todos = [...document.querySelector(sel).querySelectorAll('button, a, input, summary, [role="button"]')]
      const s = getComputedStyle(e)
      return { idx: todos.indexOf(e), outline: s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor, sombra: s.boxShadow, fondo: s.backgroundColor, texto: (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 40) }
    }, selector)
    if (a && a.idx >= 0) foco.push(a)
  }
  const visibles = foco.filter(f => { const b = sinFoco[f.idx] || {}; return f.outline !== b.outline || f.sombra !== b.sombra || f.fondo !== b.fondo })
  console.log(`${nombre}: ${datos.items} controles, ${datos.chicos.length} menores de 44 px, foco visible ${visibles.length}/${foco.length}, anuncios ${datos.vivos}`)
  for (const c of datos.chicos) console.log(`  area tactil chica: ${c.w}x${c.h} "${c.texto}"`)
  for (const f of foco.filter(x => !visibles.includes(x))) console.log(`  sin foco visible: "${f.texto}"`)
  return datos
}

test('accesibilidad: «Comprar monedas» y «Mi plan» sin infracciones serias ni criticas', async ({ page }) => {
  const fallos = []
  await createLocalAccount(page, 'E2E accesible pagos')
  for (const t of ['Omitir', 'Saltar']) {
    const b = page.getByRole('button', { name: t })
    if (await b.count()) await b.first().click()
  }

  // «Comprar monedas»: la tarjeta de paquetes de la tienda.
  await page.evaluate(() => { S.tab = 'tienda'; render() })
  await page.locator('button[data-ns-tt="mon"]').click()
  await expect(page.locator('[data-rs118pg]')).toBeVisible()
  fallos.push(...await revisar(page, '[data-rs118pg]', 'comprar monedas (tarjeta)'))
  fallos.push(...await revisar(page, 'body', 'comprar monedas (pantalla)'))
  await page.evaluate(() => document.activeElement.blur())
  await medir(page, '[data-rs118pg]', 'comprar monedas')

  // «Mi plan»: la tarjeta del plan en Perfil > Progreso.
  await page.evaluate(() => { S.tab = 'perfil'; S.ptab = 'prog'; render() })
  await expect(page.locator('[data-rs79pl]')).toBeVisible()
  fallos.push(...await revisar(page, '[data-rs79pl]', 'mi plan (tarjeta)'))
  fallos.push(...await revisar(page, 'body', 'mi plan (pantalla)'))
  await page.evaluate(() => document.activeElement.blur())
  await medir(page, '[data-rs79pl]', 'mi plan')

  expect(fallos).toEqual([])
})

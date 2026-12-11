import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v118 (11-dic): las vidas vuelven a las 24 h desde la primera perdida, y en la ventana de vidas
// hay un boton «Practica para ganar vidas» (hasta 3 vidas por ciclo).
test('vidas: temporizador de 24 h y practica para ganar hasta 3 vidas', async ({ page }) => {
  await createLocalAccount(page, 'E2E vidas')
  for (const t of ['Omitir', 'Saltar']) { const b = page.getByRole('button', { name: t }); if (await b.count()) await b.first().click() }
  // con 3 vidas y sin temporizador, antes decia «0 h 0 min»: ahora se inicia el ciclo de 24 h
  const r = await page.evaluate(() => { const u = U(); u.v = 3; u.vt = 0; u.vr = 0; vidas(u); return { vt: u.vt > 0, txt: tleft(u) } })
  expect(r.vt).toBe(true)
  expect(r.txt).toMatch(/^23 h 59 min|^24 h 0 min/)
  await page.evaluate(() => { U().v = 1 })
  // la practica da una vida por lección aprobada, hasta 3
  for (let i = 0; i < 3; i++) {
    const ok = await page.evaluate(() => { A.vid(); const L = S.L; if (!L) return false; L.ok = 5; L.i = L.qs.length; fin(); S.L = null; return true })
    expect(ok).toBe(true)
  }
  const e = await page.evaluate(() => { const u = U(); const antes = u.v; A.vid(); return { v: antes, vr: u.vr, bloquea: S.L === null } })
  expect(e.vr).toBe(3); expect(e.v).toBe(4); expect(e.bloquea).toBe(true)
  // con 2 vidas, tras 3 practicas ya no deja una cuarta
  const f = await page.evaluate(() => { const u = U(); u.v = 1; u.vr = 3; A.vid(); return S.L === null })
  expect(f).toBe(true)
  // a las 24 h se llenan y se reinicia el contador
  const g = await page.evaluate(() => { const u = U(); u.v = 1; u.vt = Date.now() - 864e5 - 1000; vidas(u); return [u.v, u.vt, u.vr] })
  expect(g).toEqual([5, 0, 0])
})

test('vidas: el boton «Practica para ganar vidas» aparece en la ventana de vidas', async ({ page }) => {
  await createLocalAccount(page, 'E2E vidas ui')
  for (const t of ['Omitir', 'Saltar']) { const b = page.getByRole('button', { name: t }); if (await b.count()) await b.first().click() }
  await page.evaluate(() => { const u = U(); u.v = 3; u.vt = Date.now(); u.vr = 0; save(); render() })
  const html = await page.evaluate(() => { S.rs42 = 'vidas'; render(); return document.body.innerText })
  expect(html).toContain('Practica para ganar vidas')
  await expect(page.locator('.rs118vp')).toBeEnabled()
  await page.locator('.rs118vp').click()
  expect(await page.evaluate(() => S.L && S.L.kind)).toBe('vid')
})

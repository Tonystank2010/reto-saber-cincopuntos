import { test, expect } from '@playwright/test'
import { createLocalAccount } from './local-account.js'

// v102 (11-dic): herramientas traidas de la beta y cronometro de las lecciones.
test('prueba antes y despues: la salida usa las mismas preguntas y se abre a los 7 dias', async ({ page }) => {
  await createLocalAccount(page, 'E2E herramientas')
  await page.evaluate(() => { S.tab = 'camino'; render() })
  await page.locator('[data-a="rhpad"]').click()
  await page.locator('[data-rh-ini]').click()
  for (let i = 0; i < 10; i++) {
    await page.locator('.rh-op:not([disabled])').first().click()
    await page.locator('[data-rh-sig]').click()
  }
  await expect(page.locator('.rh-modal h2')).toHaveText('Tu punto de partida')
  const pad = await page.evaluate(() => U().pad['Saber 11'])
  expect(pad.ids).toHaveLength(10)
  expect(pad.int).toHaveLength(1)
  await page.locator('.rh-modal [data-rh-x]').last().click()

  // antes de 7 dias no se puede repetir
  await page.locator('[data-a="rhpad"]').click()
  await expect(page.locator('.rh-modal')).toContainText('Podrás repetirla en')
  await expect(page.locator('[data-rh-ini]')).toHaveCount(0)
  await page.locator('.rh-modal [data-rh-x]').click()

  // 8 dias despues: misma prueba
  await page.evaluate(() => { const p = U().pad['Saber 11']; const d = new Date(Date.now() - 8 * 864e5); p.int[0].f = d.toISOString().slice(0, 10); save() })
  await page.locator('[data-a="rhpad"]').click()
  await page.locator('[data-rh-ini]').click()
  const vistas = new Set()
  for (let i = 0; i < 10; i++) {
    vistas.add(await page.evaluate(() => document.querySelector('.rh-modal [data-rh-q]').textContent))
    await page.locator('.rh-op:not([disabled])').first().click()
    await page.locator('[data-rh-sig]').click()
  }
  expect(vistas.size).toBe(10)
  const pad2 = await page.evaluate(() => U().pad['Saber 11'])
  expect(pad2.int).toHaveLength(2)
  expect(pad2.ids).toEqual(pad.ids)
  await expect(page.locator('.rh-modal .rh-cmp .ah')).toHaveCount(5)
})

test('calculo mental: cuenta aciertos y guarda la mejor marca', async ({ page }) => {
  await createLocalAccount(page, 'E2E calculo')
  await page.clock.install()
  await page.evaluate(() => { S.tab = 'camino'; render() })
  await page.locator('[data-a="rhcalc"]').click()
  await page.locator('[data-rh-ini]').click()
  // responde bien leyendo la respuesta del problema actual desde la pregunta
  for (let i = 0; i < 3; i++) {
    const t = await page.locator('.rh-calc').textContent()
    const r = await page.evaluate(t => {
      const n = s => +s.replace(/\./g, '')
      let m
      if ((m = t.match(/el (\d+) % de ([\d.]+)/))) return n(m[2]) * +m[1] / 100
      if ((m = t.match(/(\d+)\/(\d+) de ([\d.]+)/))) return n(m[3]) * +m[1] / +m[2]
      if ((m = t.match(/Si (\d+) cuadernos cuestan \$([\d.]+), ¿cuánto cuestan (\d+)/))) return n(m[2]) / +m[1] * +m[3]
      if ((m = t.match(/\$([\d.]+) (sube|baja) el (\d+) %/))) return n(m[1]) * (m[2] === 'sube' ? 100 + +m[3] : 100 - +m[3]) / 100
      return -1
    }, t)
    await page.locator('[data-rh-in]').fill(String(r))
    await page.locator('[data-rh-in]').press('Enter')
    await expect(page.locator('.rh-fb')).toHaveText('¡Bien!')
  }
  await page.clock.runFor(61000)
  await expect(page.locator('.rh-modal h2')).toHaveText('¡Nueva mejor marca!')
  expect(await page.evaluate(() => U().calc.mejor)).toBe(3)
})

test('la leccion muestra cronometro y las estrellas dependen de aciertos y tiempo', async ({ page }) => {
  await createLocalAccount(page, 'E2E cronometro')
  await page.evaluate(() => { S.tab = 'camino'; S.area = 'Matemáticas'; S.etapa = 0; render() })
  await page.locator('button[data-a="les"].dot').first().click()
  const ini = page.locator('button[data-a="ini"]')
  if (await ini.count()) await ini.first().click()
  await expect(page.locator('#crono')).toBeVisible()
  await expect(page.locator('#tm')).toHaveCount(0)
  // simula que la leccion empezo hace 4 minutos: con 5 de 5 queda en 2 estrellas por tiempo
  await page.evaluate(() => { S.L.cr = Date.now() - 240000 })
  for (let i = 0; i < 5; i++) {
    const r = await page.evaluate(() => S.L.qs[S.L.i].respuesta)
    await page.locator(`button.opt[data-v="${r}"]`).click()
    await page.locator('button[data-a="go"]').click()
    await page.locator('button[data-a="go"]').click()
  }
  const fin = await page.evaluate(() => ({ st: S.L.end.st, sa: S.L.sa, stt: S.L.stt }))
  expect(fin).toEqual({ st: 2, sa: 3, stt: 2 })
  await expect(page.locator('#app')).toContainText('por tiempo: 2')
})

test('album de Colombia: una lamina cada 20 aciertos y marca las nuevas', async ({ page }) => {
  await createLocalAccount(page, 'E2E album')
  await page.evaluate(() => { U().ok = 47; save(); S.tab = 'camino'; render() })
  await expect(page.locator('[data-a="rhalb"]')).toContainText('2 de 24')
  await expect(page.locator('[data-a="rhalb"]')).toContainText('hay nuevas')
  await page.locator('[data-a="rhalb"]').click()
  await expect(page.locator('.rh-lam:not(.off)')).toHaveCount(2)
  await expect(page.locator('.rh-lam .nv')).toHaveCount(2)
  await expect(page.locator('.rh-modal')).toContainText('Te faltan 13 aciertos')
  expect(await page.evaluate(() => U().alb)).toBe(2)
  await page.locator('.rh-modal [data-rh-x]').click()
  await page.locator('[data-a="rhalb"]').click()
  await expect(page.locator('.rh-lam .nv')).toHaveCount(0)
})

test('por turnos: 8 preguntas alternando nombres, sin tocar el progreso', async ({ page }) => {
  await createLocalAccount(page, 'E2E turnos')
  const antes = await page.evaluate(() => JSON.stringify({ ok: U().ok, tot: U().tot, xp: U().xp }))
  await page.evaluate(() => { S.tab = 'camino'; render() })
  await page.locator('[data-a="rhtur"]').click()
  await page.fill('[data-rh-n1]', 'Ana')
  await page.fill('[data-rh-n2]', 'Luis')
  await page.locator('[data-rh-ini]').click()
  for (let i = 0; i < 8; i++) {
    await expect(page.locator('.rh-modal h2')).toHaveText('Turno de ' + (i % 2 ? 'Luis' : 'Ana'))
    await page.locator('.rh-op:not([disabled])').first().click()
    await page.locator('[data-rh-sig]').click()
  }
  await expect(page.locator('.rh-modal h2')).toContainText('Equipo:')
  expect(await page.evaluate(() => JSON.stringify({ ok: U().ok, tot: U().tot, xp: U().xp }))).toBe(antes)
})

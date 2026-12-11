import { test, expect } from '@playwright/test'

// v108 (11-dic): la llave tambien manda en el juego local. Si la llave se apaga o se borra,
// el juego queda bloqueado en ese dispositivo, aun sin internet; una cuenta sin llave tambien.
// Se usa una nube de prueba simulada (nunca la real).
const json = body => r => r.fulfill({ status: 200, contentType: 'application/json', body })

async function crearCuenta(page, estado) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'RS_NUBE', { configurable: true, value: { url: 'https://prueba-e2e.supabase.co', clave: 'test-key' } })
  })
  await page.route('**/rest/v1/rpc/rs_llave_valida', json('true'))
  await page.route('**/rest/v1/rpc/rs_llave_estado', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(estado.v) }))
  await page.goto('/juego/Reto-Saber.html')
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await page.locator('#nm').waitFor()
  await page.locator('input[name="rsex"][value="Saber 11"]').check()
  await page.locator('#llave').fill('rs-prue-ba00-0000')
  await page.locator('#nm').fill('Ana Local')
  await page.locator('#em').fill('ana.local@reto.test')
  await page.locator('#pw').fill('Clave123')
  await page.locator('#gr').selectOption('11.º')
  await page.locator('input[name="rsedad"][value="may"]').check()
  await page.locator('#cn').check()
  await page.locator('button[data-a="new"]').click()
  await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } })
  const saltar = page.locator('button[data-a="rs52skip"]')
  if (await saltar.isVisible().catch(() => false)) await saltar.click()
}

test('llave apagada: bloquea el juego local, sigue bloqueado sin internet y se libera al reactivarla', async ({ page }) => {
  const estado = { v: 'activa' }
  await crearCuenta(page, estado)
  expect(await page.evaluate(() => U().llave)).toBe('RS-PRUE-BA00-0000')
  await page.evaluate(() => RSBAN.revisarLlave())
  await expect(page.locator('[data-ban]')).toHaveCount(0)

  estado.v = 'desactivada'
  await page.evaluate(() => RSBAN.revisarLlave())
  const b = page.locator('[data-ban]')
  await expect(b).toContainText('Tu acceso fue retirado')
  await expect(b.locator('#rsllv')).toBeVisible()
  await expect(page.locator('nav')).toHaveCount(0)

  // sin internet: sigue bloqueado
  await page.unroute('**/rest/v1/rpc/rs_llave_estado')
  await page.route('**/rest/v1/rpc/rs_llave_estado', r => r.abort())
  await page.reload()
  await expect(page.locator('[data-ban]')).toContainText('Tu acceso fue retirado')
  await page.evaluate(() => RSBAN.revisarLlave())
  await expect(page.locator('[data-ban]')).toContainText('Tu acceso fue retirado')

  // la duena la vuelve a activar
  await page.unroute('**/rest/v1/rpc/rs_llave_estado')
  await page.route('**/rest/v1/rpc/rs_llave_estado', json('"activa"'))
  await page.locator('[data-ban] button[data-a="banrev"]').click()
  await expect(page.locator('[data-ban]')).toHaveCount(0)
  await expect(page.locator('nav')).toBeVisible()
})

test('cuenta sin llave: pide una llave y se libera al activarla con la cuenta en la nube', async ({ page }) => {
  const estado = { v: 'no_existe' }
  await crearCuenta(page, estado)
  await page.evaluate(() => { delete U().llave; save() })
  await page.evaluate(() => RSBAN.revisarLlave())
  const b = page.locator('[data-ban]')
  await expect(b).toContainText('Necesitas una llave de acceso')

  await b.locator('#rsllv').fill('mala')
  await b.locator('button[data-a="llvok"]').click()
  await expect(b.locator('[data-banmsg]')).toContainText('tal como te la entregaron')

  await b.locator('#rsllv').fill('RS-NUEV-A000-0001')
  await b.locator('button[data-a="llvok"]').click()
  await expect(b.locator('[data-banmsg]')).toContainText(/contraseña|conexión con tu cuenta/)

  // con sesion en la nube (simulada) la llave se reclama
  await page.evaluate(() => {
    RS27.sesion = () => 'uid-prueba'
    RS27.cliente = () => ({ rpc: async (f, a) => ({ data: f === 'rs_reclamar_llave' && a.p_codigo === 'RS-NUEV-A000-0001', error: null }) })
  })
  await b.locator('button[data-a="llvok"]').click()
  await expect(page.locator('[data-ban]')).toHaveCount(0)
  expect(await page.evaluate(() => U().llave)).toBe('RS-NUEV-A000-0001')
})

test('el profesor no queda bloqueado por la llave', async ({ page }) => {
  const estado = { v: 'desactivada' }
  await crearCuenta(page, estado)
  await page.evaluate(() => { RS79.rol = 'profesor'; return RSBAN.revisarLlave() })
  await expect(page.locator('[data-ban]')).toHaveCount(0)
  await expect(page.locator('nav')).toBeVisible()
})

// v119 (11-dic): Enter activa la llave y una revision antigua que seguia en vuelo no vuelve a bloquear.
test('llave: Enter la activa y se desbloquea al instante aunque haya una revision vieja en vuelo', async ({ page }) => {
  const estado = { v: 'desactivada' }
  await crearCuenta(page, estado)
  await page.evaluate(() => RSBAN.revisarLlave())
  const b = page.locator('[data-ban]')
  await expect(b).toContainText('Tu acceso fue retirado')
  await page.evaluate(() => {
    RS27.sesion = () => 'uid-prueba'
    RS27.cliente = () => ({ rpc: async (f, a) => ({ data: f === 'rs_reclamar_llave' && a.p_codigo === 'RS-NUEV-A000-0002', error: null }) })
  })
  // una revision lenta, lanzada antes, que contestaria "desactivada" despues de reclamar
  await page.route('**/rest/v1/rpc/rs_llave_estado', async r => { await new Promise(x => setTimeout(x, 1500)); r.fulfill({ status: 200, contentType: 'application/json', body: '"desactivada"' }) })
  await page.evaluate(() => { window.__rev = RSBAN.revisarLlave() })
  await b.locator('#rsllv').fill('rs-nuev-a000-0002')
  await b.locator('#rsllv').press('Enter')
  await expect(page.locator('[data-ban]')).toHaveCount(0, { timeout: 2000 })
  await page.evaluate(() => window.__rev)
  await page.waitForTimeout(300)
  await expect(page.locator('[data-ban]')).toHaveCount(0)
  expect(await page.evaluate(() => !!U().llvOff)).toBe(false)
})

// v126 (11-dic): cuenta que existe solo en este dispositivo: se crea en la nube con la llave y se desbloquea.
test('llave: sin cuenta en la nube pide una contrasena valida, la crea y desbloquea', async ({ page }) => {
  const estado = { v: 'no_existe' }
  await crearCuenta(page, estado)
  await page.evaluate(() => { delete U().llave; save() })
  await page.evaluate(() => RSBAN.revisarLlave())
  const b = page.locator('[data-ban]')
  await page.evaluate(() => {
    RS27.sesion = () => null
    RS27.cliente = () => ({
      auth: {
        getSession: async () => ({ data: { session: null } }),
        signInWithPassword: async () => ({ data: {}, error: { message: 'Invalid login credentials' } }),
        signUp: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null })
      },
      rpc: async () => ({ data: true, error: null })
    })
  })
  await b.locator('#rsllv').fill('RS-NUEV-A000-0002')
  await b.locator('button[data-a="llvok"]').click()
  await b.locator('#rsllvpw').fill('debil')
  await b.locator('button[data-a="llvok"]').click()
  await expect(b.locator('[data-banmsg]')).toContainText('mayúscula')
  await b.locator('#rsllvpw').fill('Clave1234')
  await b.locator('button[data-a="llvok"]').click()
  await expect(page.locator('[data-ban]')).toHaveCount(0)
  expect(await page.evaluate(() => U().llave)).toBe('RS-NUEV-A000-0002')
})

// v127 (11-dic): "¿Olvidaste tu contraseña?" se ve siempre en Entrar (con nube) y la regla de contrasena es la del servidor.
test('entrar: el enlace de olvide mi contrasena se ve sin escribir el correo y pide correo valido', async ({ page }) => {
  await page.goto('/juego/Reto-Saber.html')
  await page.evaluate(() => { window.RS_NUBE = { url: 'https://x.supabase.co', clave: 'k' }; S.view = 'auth'; S.at = 'in'; render() })
  const olv = page.locator('[data-a="rs100olv"]')
  await expect(olv).toBeVisible()
  await olv.click()
  await expect(page.locator('#rs100olvm')).toContainText('correo')
  expect(await page.evaluate(() => RS100.claveOk('clave1234'))).toBe(false)
  expect(await page.evaluate(() => RS100.claveOk('Clave1234'))).toBe(true)
})

// v128 (11-dic): una cuenta ya registrada en la nube que no tiene llave anotada es anterior a las llaves y entra sin pedirla.
test('cuenta anterior a las llaves (con sesion en la nube y sin llave) no pide llave', async ({ page }) => {
  const estado = { v: 'no_existe' }
  await crearCuenta(page, estado)
  await page.evaluate(() => { delete U().llave; save() })
  await page.evaluate(() => {
    RS27.sesion = () => 'uid-anterior'
    RS27.cliente = () => ({ rpc: async f => ({ data: f === 'rs_mi_llave' ? null : 'no_existe', error: null }) })
    return RSBAN.revisarLlave()
  })
  await expect(page.locator('[data-ban]')).toHaveCount(0)
  await expect(page.locator('nav')).toBeVisible()
})

// v128 (11-dic): un correo similar (Gmail con puntos o +algo) cuenta como el mismo.
test('registro: correo similar a uno existente se considera usado', async ({ page }) => {
  await page.goto('/juego/Reto-Saber.html')
  const r = await page.evaluate(() => [correoBase('A.B+x@Gmail.com'), correoBase('ab@gmail.com'), correoBase('a.b@colegio.edu.co'), correoBase('ab@colegio.edu.co')])
  expect(r[0]).toBe(r[1])
  expect(r[2]).not.toBe(r[3])
})

// v130 (11-dic): desde la pantalla de la llave se puede eliminar del dispositivo una cuenta que solo existe aqui.
test('pantalla de llave: eliminar la cuenta local con dos toques', async ({ page }) => {
  const estado = { v: 'no_existe' }
  await crearCuenta(page, estado)
  await page.evaluate(() => { delete U().llave; save() })
  await page.evaluate(() => RSBAN.revisarLlave())
  const b = page.locator('[data-ban]')
  await expect(b).toContainText('Necesitas una llave de acceso')
  const n0 = await page.evaluate(() => Object.keys(DB.users).length)
  await b.locator('[data-a="rs130del"]').click()
  expect(await page.evaluate(() => Object.keys(DB.users).length)).toBe(n0)
  await b.locator('[data-a="rs130del"]').click()
  expect(await page.evaluate(() => Object.keys(DB.users).length)).toBe(n0 - 1)
  await expect(page.locator('[data-ban]')).toHaveCount(0)
})

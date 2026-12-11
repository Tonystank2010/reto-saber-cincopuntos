// Crea una cuenta local y deja la app lista (sin tutorial).
// 3-dic: el formulario de registro puede volver a pintarse justo despues de llenarlo (scripts que
// terminan de cargar) y borrar nombre y clave; entonces la cuenta no se creaba y la prueba esperaba
// 15 s en vano. Ahora se espera a que la pagina se asiente, se comprueba lo escrito antes de enviar
// y, si la app no abre, se vuelve a llenar y enviar (hasta 3 intentos).
export async function createLocalAccount(page, name) {
  const alias = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const correo = `e2e-${alias}@reto.test`

  await page.goto('/juego/Reto-Saber.html')
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()

  await registrar(page, name, correo)

  const saltar = page.locator('button[data-a="rs52skip"]')
  try {
    await saltar.waitFor({ state: 'visible', timeout: 5000 })
  } catch (error) {
    if (error.name !== 'TimeoutError') throw error
  }
  if (await saltar.isVisible()) await saltar.click()
  await page.locator('nav').waitFor()
}

// Llena y envia el formulario de registro ya abierto ("Crear cuenta" pulsado), con reintentos.
export async function registrar(page, nombre, correo) {
  await page.waitForLoadState('networkidle')
  const enApp = () => page.evaluate(() => { try { return S.view === 'app' } catch (e) { return false } })
  for (let intento = 1; intento <= 3 && !(await enApp()); intento++) {
    await page.locator('#nm').waitFor()
    await page.locator('#nm').fill(nombre)
    await page.locator('#em').fill(correo)
    await page.locator('#pw').fill('Clave123')
    { const ex = page.locator('input[name="rsex"][value="Saber 11"]'); if (await ex.count()) await ex.check() }
    await page.locator('#cn').check()
    const lleno = await page.evaluate(([n, e]) => {
      const v = id => (document.getElementById(id) || {}).value
      const cn = document.getElementById('cn')
      return !!v('nm') && n.startsWith(v('nm')) && v('em') === e && v('pw') === 'Clave123' && !!(cn && cn.checked)
    }, [nombre, correo])
    if (!lleno) continue
    await page.locator('button[data-a="new"]').click()
    try {
      await page.waitForFunction(() => { try { return S.view === 'app' } catch (e) { return false } }, null, { timeout: 8000 })
    } catch (error) {
      if (error.name !== 'TimeoutError' || intento === 3) throw error
    }
  }
  if (!(await enApp())) throw new Error('No se pudo crear la cuenta local de prueba')
}

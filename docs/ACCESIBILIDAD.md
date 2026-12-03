# Accesibilidad

Auditoría automática con [axe-core](https://github.com/dequelabs/axe-core) (`@axe-core/playwright`)
contra WCAG 2.1 niveles A y AA. La corre la prueba `tests/e2e/accesibilidad.spec.js` en cada CI y
falla si aparece cualquier infracción **seria o crítica**.

## Pantallas auditadas

| Pantalla | Cómo se llega | Resultado (3 de diciembre de 2026) |
| --- | --- | --- |
| Página de inicio (`/`) | carga directa | sin infracciones serias ni críticas |
| Entrada del juego (`/juego/Reto-Saber.html`) | carga directa, sin sesión | sin infracciones serias ni críticas |
| Una lección | cuenta local nueva → primera área → lección de hoy | sin infracciones serias ni críticas |
| Perfil | pestaña Perfil | sin infracciones serias ni críticas |

La auditoría espera a que terminen las animaciones de entrada: si no, axe mide los colores a mitad
del desvanecimiento y reporta contrastes falsos (1,4:1) que una persona nunca ve.

## Lo que se encontró y se corrigió

| Problema | Dónde | Antes | Corrección |
| --- | --- | --- | --- |
| Contraste del texto gris (`--gris`) | inicio, `landing.html` y páginas legales | `#64748b` sobre `#f6f7fb` = 4,44:1 (mínimo 4,5:1) | `#5b6b80` = 5,08:1 |
| Insignias bloqueadas ilegibles | Perfil → Insignias e Insignias extra | `opacity:.5` sobre todo el chip: texto a 3,11:1 | borde punteado e ícono atenuado; el texto conserva el color normal (`.chip.rsbq`) y el chip lleva `title="Por desbloquear"` |

## Pendiente (no bloquea)

- La auditoría cubre el tema claro en un viewport de celular (420 × 860). Falta repetirla en tema
  oscuro y en escritorio.
- axe solo detecta alrededor de un tercio de los problemas de WCAG. Conviene una revisión manual
  con lector de pantalla (TalkBack en Android, VoiceOver en iPhone) del registro y de una lección.

## Cómo correrla

```bash
npx playwright test tests/e2e/accesibilidad.spec.js
```

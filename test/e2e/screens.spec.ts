import { buildDocx, frac, math, para, run } from '../lib/docx/buildDocx'
import { expect, test, type Page } from '@playwright/test'

const capture = (page: Page, project: string) => async (name: string, fullPage = true) => {
  const root = process.env.E2E_SCREEN_DIR ?? 'e2e-screens'
  const viewportWidth = page.viewportSize()!.width
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewportWidth + 1)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `${root}/${project}/${name}.png`, fullPage, scale: 'css', animations: 'disabled' })
}

const JOSE = 'José M.'
const SANTIAGO = 'Santiago Paz'

async function signInAs(page: Page, name: string) {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  await page.getByRole('button', { name: new RegExp(name) }).click()
}

const setExamStatus = (page: Page, id: string, status: string) =>
  page.evaluate(
    ([examId, value]) => {
      const key = 'app:v1:exam-status'
      const map = JSON.parse(localStorage.getItem(key) ?? '{}')
      map[examId] = value
      localStorage.setItem(key, JSON.stringify(map))
    },
    [id, status],
  )

test.beforeEach(async ({ page }) => {
  await page.goto('/login')
  await page.evaluate(() => localStorage.clear())
})

test('login', async ({ page }, info) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  await capture(page, info.project.name)('01-login')
})

test('teacher', async ({ page }, info) => {
  const shot = capture(page, info.project.name)
  await signInAs(page, JOSE)
  await expect(page.getByRole('heading', { name: 'Elegí una materia' })).toBeVisible()
  await shot('10-docente-materias')

  await page.getByRole('link', { name: 'Entrar a Matemática' }).click()
  await expect(page.getByRole('navigation', { name: 'Docente' }).getByRole('link', { name: 'Exámenes' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByText('Examen 1 · 1.er parcial')).toBeVisible()
  await shot('11-docente-examenes')

  await page.goto('/docente/examen/mat-examen-1')
  await expect(page.getByText('Examen en vivo')).toBeVisible()
  await shot('12-docente-en-vivo')

  await setExamStatus(page, 'mat-examen-1', 'closed')
  await page.goto('/docente/examen/mat-examen-1')
  await expect(page.getByRole('button', { name: 'Publicar notas' })).toBeVisible()
  await shot('13-docente-cerrado')

  await page.goto('/docente/examen/fis-examen-1')
  const play = page.getByRole('button', { name: 'Iniciar examen' })
  await expect(play).toBeEnabled()
  await shot('15-docente-listo')
  await play.click()
  await expect(page.getByText('Examen en vivo')).toBeVisible()
})

test('student', async ({ page }, info) => {
  const shot = capture(page, info.project.name)
  await signInAs(page, SANTIAGO)
  await expect(page.getByText('Matemática').first()).toBeVisible()
  await shot('20-alumno-materias')

  await page.goto('/alumno/materia/matematica')
  await expect(page.getByRole('heading', { name: 'Matemática' })).toBeVisible()
  await shot('21-alumno-materia')

  await page.goto('/alumno/examen/mat-examen-1')
  await expect(page.getByRole('button', { name: /empezar/i })).toBeVisible()
  await shot('22-alumno-confirmar')

  await page.getByRole('button', { name: /empezar/i }).click()
  await expect(page.getByText(/Pregunta 1 de 6/)).toBeVisible()
  const option = page.getByRole('radio').first()
  await option.focus()
  await expect(option).toBeFocused()
  await option.press('Space')
  await expect(option).toBeChecked()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  await expect(page.getByRole('button', { name: 'Anterior' })).toBeDisabled()
  await page.mouse.move(0, 0)
  await shot('23-alumno-rindiendo')
  await expect(page.getByRole('timer')).toBeVisible()

  const mark = page.getByRole('button', { name: 'Marcar para revisar' })
  await mark.click()
  await expect(mark).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Pregunta 2 de 6' })).toBeVisible()
  await page.getByRole('button', { name: 'Anterior' }).click()
  await expect(option).toBeChecked()
  await expect(mark).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Finalizar y enviar' }).click()
  await expect(page.getByRole('heading', { name: '¿Enviar el examen?' })).toBeVisible()
  await shot('25-alumno-finalizar')
  await page.getByRole('button', { name: 'Enviar ahora' }).click()
  await expect(page.getByRole('heading', { name: 'Examen enviado' })).toBeVisible()
  await shot('26-alumno-enviado')
  await page.getByRole('link', { name: 'Volver a mis materias' }).click()
  await page.getByRole('button', { name: 'Salir' }).click()

  await signInAs(page, JOSE)
  await page.goto('/docente/examen/mat-examen-1')
  await page.getByRole('button', { name: 'Cerrar examen', exact: true }).click()
  await page.getByRole('button', { name: 'Sí, cerrar examen' }).click()
  await page.getByRole('button', { name: 'Publicar notas', exact: true }).click()
  await page.getByRole('button', { name: 'Sí, publicar notas' }).click()
  await expect(page.getByText('Notas publicadas')).toBeVisible()
  await shot('14-docente-publicado')
  await page.getByRole('button', { name: 'Salir' }).click()

  await signInAs(page, SANTIAGO)
  await page.goto('/alumno/examen/mat-examen-1/nota')
  await expect(page.getByRole('heading', { name: 'Tu nota' })).toBeVisible()
  await expect(page.getByText('Tu respuesta')).toBeVisible()
  await shot('24-alumno-nota')
  await page.getByRole('button', { name: /En blanco/ }).click()
  await expect(page.locator('.katex').first()).toBeVisible()
  await expect(page.locator('.katex-error')).toHaveCount(0)
  await shot('27-alumno-revision')
})

test('question bank', async ({ page }, info) => {
  const shot = capture(page, info.project.name)
  await signInAs(page, JOSE)
  await page.getByRole('link', { name: 'Entrar a Matemática' }).click()
  const nav = page.getByRole('navigation', { name: 'Docente' })
  await page.keyboard.press('Tab')
  const bank = nav.getByRole('link', { name: 'Banco de preguntas' })
  await bank.focus()
  await expect(bank).toBeFocused()
  await expect(bank).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await expect(bank).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Banco de preguntas' })).toBeVisible()
  await shot('30-docente-banco')

  await page.goto('/docente/materia/matematica/banco/q9')
  await expect(page.getByRole('heading', { name: 'Editar pregunta' })).toBeVisible()
  await shot('31-docente-editor')
})

test('exam builder', async ({ page }, info) => {
  const shot = capture(page, info.project.name)
  await signInAs(page, JOSE)
  await page.goto('/docente/materia/matematica/examen/nuevo')
  await expect(page.getByRole('heading', { name: 'Armar examen' })).toBeVisible()
  await shot('32a-docente-armar-examen-vacio')
  await page.getByRole('checkbox', { name: 'Elegir pregunta q7' }).check()
  await page.getByRole('checkbox', { name: 'Elegir pregunta q8' }).check()
  await shot('32-docente-armar-examen')
  await page.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(page.getByRole('alert')).toHaveText('Falta el nombre.')
  await shot('36-docente-error-validacion')
})

test('formula field works with the real MathLive', async ({ page }, info) => {
  const shot = capture(page, info.project.name)
  await signInAs(page, JOSE)
  await page.goto('/docente/materia/matematica/banco/nueva')
  await page.getByRole('textbox', { name: 'Enunciado' }).fill('Calculá ')
  await page.getByRole('button', { name: 'Insertar fórmula en Enunciado' }).click()
  const field = page.locator('math-field').first()
  await expect(field).toBeVisible()
  await field.pressSequentially('x^2+1')
  await expect.poll(() => field.evaluate((el) => (el as HTMLElement & { value: string }).value)).toContain('x^2')
  await shot('33-docente-editor-formula')
})

test('import from Word reads a real .docx in the browser', async ({ page }, info) => {
  const shot = capture(page, info.project.name)
  await signInAs(page, JOSE)
  await page.goto('/docente/materia/matematica/banco/importar')
  const file = buildDocx([
    para('1 - El valor de ', math(frac('111', '350')), ' es:'),
    para('a) 3'),
    para('b) ', run('4', { b: true })),
    para('c) 5'),
    para('d) 6'),
    para('e) 7'),
    para('2 - La capital de Francia es:'),
    para('a) Roma'),
    para('b) París'),
    para('c) Madrid'),
    para('d) Lima'),
    para('e) Quito'),
  ])
  await page.getByLabel(/archivo word/i).setInputFiles({
    name: 'Matematica_1er_parcial.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from(file),
  })
  await expect(page.getByText('2 preguntas detectadas')).toBeVisible()
  await expect(page.locator('.katex').first()).toBeVisible()
  await shot('34-docente-importar-word')
})

test('the dropdown opens as our own styled list', async ({ page }, info) => {
  const shot = capture(page, info.project.name)
  await signInAs(page, JOSE)
  await page.goto('/docente/materia/matematica/banco')
  const instance = page.getByRole('combobox', { name: 'Instancia' })
  await instance.scrollIntoViewIfNeeded()
  await instance.click()
  await expect(page.getByRole('option', { name: '2.º parcial' })).toBeVisible()
  await shot('35-dropdown-abierto', false)
  await page.getByRole('option', { name: '2.º parcial' }).click()
  await expect(instance).toContainText('2.º parcial')
})


test('bank keeps each question status and edit action inside the viewport', async ({ page }, info) => {
  await signInAs(page, JOSE)
  await page.goto('/docente/materia/matematica/banco')
  const row = page.getByRole('row').filter({ hasText: 'Calculá el siguiente límite' })
  await row.scrollIntoViewIfNeeded()
  const status = row.getByText('Validada', { exact: true })
  const edit = row.getByRole('link', { name: 'Editar', exact: true })
  await expect(status).toBeInViewport({ ratio: 1 })
  await expect(edit).toBeInViewport({ ratio: 1 })
  await page.getByRole('searchbox', { name: 'Buscar por enunciado' }).fill('Sin coincidencias')
  await expect(page.getByText('Ninguna pregunta coincide con los filtros.')).toBeVisible()
  await capture(page, info.project.name)('37-docente-banco-sin-coincidencias')
})

test('starting an exam exposes its loading state and disables the action', async ({ page }, info) => {
  await page.route('**/src/api/index.ts*', async (route) => {
    const response = await route.fetch()
    const source = await response.text()
    await route.fulfill({
      response,
      body: `${source}
        const originalStartAttempt = api.startAttempt;
        api.startAttempt = async (examId) => {
          await new Promise((resolve) => {
            document.addEventListener('resume-test-attempt', resolve, { once: true });
          });
          return originalStartAttempt(examId);
        };
      `,
    })
  })
  await signInAs(page, SANTIAGO)
  await page.goto('/alumno/examen/mat-examen-1')
  const start = page.getByRole('button', { name: 'Empezar examen' })
  if (info.project.name === 'desktop-1440') {
    const background = await start.evaluate((element) => getComputedStyle(element).backgroundColor)
    await start.hover()
    await expect.poll(() => start.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(background)
  }
  await start.click()
  await expect(page.getByRole('button', { name: 'Iniciando examen…' })).toBeDisabled()
  await capture(page, info.project.name)('28-alumno-iniciando')
  await page.evaluate(() => document.dispatchEvent(new Event('resume-test-attempt')))
  await expect(page.getByRole('heading', { name: 'Pregunta 1 de 6' })).toBeVisible()
})

test('standings rank the closed exam and fit the viewport', async ({ page }, info) => {
  await signInAs(page, JOSE)
  await page.evaluate(() => {
    const attempt = (email: string, answers: Record<string, string>) => ({
      examId: 'mat-examen-1',
      studentEmail: email,
      startedAt: 0,
      status: 'submitted',
      order: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'],
      answers,
      marked: [],
    })
    localStorage.setItem(
      'app:v1:attempts',
      JSON.stringify({
        'mat-examen-1:camila.rojas@example.com': attempt('camila.rojas@example.com', { q1: 'c', q2: 'b', q3: 'b', q4: 'b', q5: 'b', q6: 'b' }),
        'mat-examen-1:santiago.paz@example.com': attempt('santiago.paz@example.com', { q1: 'c', q2: 'a' }),
      }),
    )
  })
  await setExamStatus(page, 'mat-examen-1', 'closed')
  await page.goto('/docente/materia/matematica')
  await page.getByRole('link', { name: 'Posiciones' }).click()
  await expect(page.getByRole('heading', { name: 'Posiciones' })).toBeVisible()
  const first = page.getByRole('row').filter({ hasText: 'Camila Rojas' })
  await expect(first.getByText('Destacado')).toBeInViewport({ ratio: 1 })
  const dnt = page.getByRole('row').filter({ hasText: 'Mateo Benítez' })
  await dnt.scrollIntoViewIfNeeded()
  await expect(dnt.getByText('No rindió')).toBeInViewport({ ratio: 1 })
  await capture(page, info.project.name)('38-docente-posiciones')
  await page.getByRole('button', { name: 'Necesitan apoyo' }).click()
  await expect(page.getByText('Santiago Paz')).toBeVisible()
  await expect(page.getByText('Camila Rojas')).toHaveCount(0)
  await capture(page, info.project.name)('39-docente-posiciones-filtrado')
  await page.getByRole('button', { name: 'General' }).click()
  await expect(page.getByRole('heading', { name: 'Ranking general' })).toBeVisible()
  await expect(page.getByText('Promedio por examen')).toBeVisible()
  // The table exposed to assistive technology has as many headers as cells in each row, at every width.
  const headers = await page.getByRole('columnheader').count()
  expect(headers).toBeGreaterThan(0)
  for (const row of await page.getByRole('row').filter({ has: page.getByRole('cell') }).all()) {
    await expect(row.getByRole('cell')).toHaveCount(headers)
  }
  await capture(page, info.project.name)('40-docente-posiciones-general')
})

test('a screen that is slow to download shows "Cargando…" and keeps the teacher menu', async ({ page }, info) => {
  let release!: () => void
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/src/pages/StandingsPage.tsx*', async (route) => {
    await released
    await route.continue()
  })
  await signInAs(page, JOSE)
  await page.goto('/docente/materia/matematica')
  await expect(page.getByRole('heading', { name: 'Exámenes' })).toBeVisible()
  await page.getByRole('link', { name: 'Posiciones' }).click()
  await expect(page.getByRole('status')).toHaveText('Cargando…')
  await expect(page.getByRole('link', { name: 'Posiciones' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Exámenes' })).toHaveCount(0)
  await capture(page, info.project.name)('41-docente-cargando-pantalla')
  release()
  await expect(page.getByRole('heading', { name: 'Posiciones' })).toBeVisible()
})

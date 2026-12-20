import { buildDocx, frac, math, para, run } from '../lib/docx/buildDocx'
import { expect, test, type Page } from '@playwright/test'

/**
 * Takes pictures of the main screens so the design can be reviewed without clicking around.
 * Not assertions about behavior (the Vitest suite covers that); output goes to e2e-screens/<project>/.
 */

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
  await page.screenshot({ path: `e2e-screens/${info.project.name}/01-login.png`, fullPage: true })
})

test('teacher', async ({ page }, info) => {
  const shot = (name: string) => page.screenshot({ path: `e2e-screens/${info.project.name}/${name}.png`, fullPage: true })
  await signInAs(page, JOSE)
  await expect(page.getByRole('heading', { name: 'Elegí una materia' })).toBeVisible()
  await shot('10-docente-materias')

  await page.goto('/docente/materia/matematica')
  await expect(page.getByText('Examen 1 · 1.er parcial')).toBeVisible()
  await shot('11-docente-examenes')

  await page.goto('/docente/examen/mat-examen-1')
  await expect(page.getByText('Examen en vivo')).toBeVisible()
  await shot('12-docente-en-vivo')

  await setExamStatus(page, 'mat-examen-1', 'closed')
  await page.goto('/docente/examen/mat-examen-1')
  await expect(page.getByRole('button', { name: 'Publicar notas' })).toBeVisible()
  await shot('13-docente-cerrado')
})

test('student', async ({ page }, info) => {
  const shot = (name: string) => page.screenshot({ path: `e2e-screens/${info.project.name}/${name}.png`, fullPage: true })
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
  await page.getByRole('radio').first().check({ force: true }).catch(() => {})
  await shot('23-alumno-rindiendo')

  await setExamStatus(page, 'mat-examen-1', 'published')
  await page.goto('/alumno/examen/mat-examen-1/nota')
  await expect(page.getByRole('heading', { name: /tu nota|no rendiste|todavía/i })).toBeVisible()
  await shot('24-alumno-nota')
})

test('question bank', async ({ page }, info) => {
  const shot = (name: string) => page.screenshot({ path: `e2e-screens/${info.project.name}/${name}.png`, fullPage: true })
  await signInAs(page, JOSE)
  await page.goto('/docente/materia/matematica/banco')
  await expect(page.getByRole('heading', { name: 'Banco de preguntas' })).toBeVisible()
  await shot('30-docente-banco')

  await page.goto('/docente/materia/matematica/banco/q9')
  await expect(page.getByRole('heading', { name: 'Editar pregunta' })).toBeVisible()
  await shot('31-docente-editor')
})

test('exam builder', async ({ page }, info) => {
  const shot = (name: string) => page.screenshot({ path: `e2e-screens/${info.project.name}/${name}.png`, fullPage: true })
  await signInAs(page, JOSE)
  await page.goto('/docente/materia/matematica/examen/nuevo')
  await expect(page.getByRole('heading', { name: 'Armar examen' })).toBeVisible()
  await shot('32a-docente-armar-examen-vacio')
  await page.getByRole('checkbox', { name: 'Elegir pregunta q7' }).check()
  await page.getByRole('checkbox', { name: 'Elegir pregunta q8' }).check()
  await shot('32-docente-armar-examen')
})

test('formula field works with the real MathLive', async ({ page }, info) => {
  const shot = (name: string) => page.screenshot({ path: `e2e-screens/${info.project.name}/${name}.png`, fullPage: true })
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
  const shot = (name: string) => page.screenshot({ path: `e2e-screens/${info.project.name}/${name}.png`, fullPage: true })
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


import type { ExamStatus, Subject } from '../types'

interface Person {
  email: string
  name: string
}

interface SeedSubject extends Subject {
  teacherEmail: string
  studentEmails: string[]
}

interface SeedQuestion {
  id: string
  topic: string
  kind: 'theory' | 'practice'
  text: string
  options: { id: string; text: string }[]
  /** Server-side only: never copied into anything the student receives. */
  correct: string
  explanation: string
}

interface SeedExam {
  id: string
  subjectId: string
  title: string
  durationMinutes: number
  /** Where the exam starts; the state that changes lives in storage. */
  status: Extract<ExamStatus, 'ready' | 'live'>
  questions: SeedQuestion[]
}

const teachers: Person[] = [
  { email: 'jose.m@example.com', name: 'José M.' },
  { email: 'lucia.r@example.com', name: 'Lucía R.' },
]

const students: Person[] = [
  { email: 'santiago.paz@example.com', name: 'Santiago Paz' },
  { email: 'camila.rojas@example.com', name: 'Camila Rojas' },
  { email: 'mateo.benitez@example.com', name: 'Mateo Benítez' },
]

/** Valid Google accounts that are not in the lists above: they must see "not enrolled". */
const notEnrolled: Person[] = [{ email: 'valeria.gomez@example.com', name: 'Valeria Gómez' }]

const subject = (
  id: string,
  name: string,
  studentEmails: string[],
  teacher: Person = teachers[0],
): SeedSubject => ({
  id,
  name,
  teacherName: teacher.name,
  teacherEmail: teacher.email,
  studentEmails,
})

const subjects: SeedSubject[] = [
  subject('matematica', 'Matemática', [
    'santiago.paz@example.com',
    'camila.rojas@example.com',
    'mateo.benitez@example.com',
  ]),
  subject('fisica', 'Física', ['santiago.paz@example.com', 'camila.rojas@example.com']),
  subject('quimica', 'Química', []),
  subject('biologia', 'Biología', []),
  subject('comunicacion', 'Comunicación y castellano', []),
  subject('geografia', 'Geografía', [], teachers[1]),
]

const exams: SeedExam[] = [
  {
    id: 'mat-prueba-1',
    subjectId: 'matematica',
    title: 'Prueba 1 · 1.er parcial',
    durationMinutes: 90,
    status: 'live',
    questions: [
      {
        id: 'q1',
        topic: 'T4 · Límites',
        kind: 'practice',
        text: 'Calculá el siguiente límite: $\\lim_{x \\to 2} \\frac{x^2 - 4}{x - 2}$',
        options: [
          { id: 'a', text: '$0$' },
          { id: 'b', text: '$2$' },
          { id: 'c', text: '$4$' },
          { id: 'd', text: '$8$' },
          { id: 'e', text: 'El límite no existe' },
        ],
        correct: 'c',
        explanation:
          'Factorizá el numerador: $(x^2 - 4)/(x - 2) = x + 2$. Cuando $x$ tiende a 2, el resultado tiende a 4.',
      },
      {
        id: 'q2',
        topic: 'T5 · Derivadas',
        kind: 'practice',
        text: 'Derivá $f(x) = x^3 \\sin x$',
        options: [
          { id: 'a', text: '$3x^2 \\sin x$' },
          { id: 'b', text: '$3x^2 \\sin x + x^3 \\cos x$' },
          { id: 'c', text: '$x^3 \\cos x$' },
          { id: 'd', text: '$3x^2 \\cos x$' },
          { id: 'e', text: '$3x^2 + \\cos x$' },
        ],
        correct: 'b',
        explanation: 'Regla del producto: $(uv)\' = u\'v + uv\'$.',
      },
      {
        id: 'q3',
        topic: 'T5 · Derivadas',
        kind: 'theory',
        text: 'Verdadero o falso: toda función continua es derivable.',
        options: [
          { id: 'a', text: 'Verdadero' },
          { id: 'b', text: 'Falso' },
        ],
        correct: 'b',
        explanation: 'Contraejemplo: $f(x) = |x|$ es continua en 0 pero no derivable.',
      },
      {
        id: 'q4',
        topic: 'T6 · Integrales',
        kind: 'practice',
        text: 'Calculá $\\int (2x + 3)\\,dx$',
        options: [
          { id: 'a', text: '$x^2 + 3$' },
          { id: 'b', text: '$x^2 + 3x + C$' },
          { id: 'c', text: '$2x^2 + 3x + C$' },
          { id: 'd', text: '$x^2 + 3x$' },
          { id: 'e', text: '$2x + 3 + C$' },
        ],
        correct: 'b',
        explanation: 'Integrá término a término y no olvides la constante $C$.',
      },
      {
        id: 'q5',
        topic: 'T6 · Integrales',
        kind: 'theory',
        text: 'La integral indefinida de una función es...',
        options: [
          { id: 'a', text: 'un número' },
          { id: 'b', text: 'una familia de funciones que difieren en una constante' },
          { id: 'c', text: 'siempre una función constante' },
          { id: 'd', text: 'la derivada de la función' },
        ],
        correct: 'b',
        explanation: 'Si $F$ es una primitiva, todas las demás son $F + C$.',
      },
      {
        id: 'q6',
        topic: 'T4 · Límites',
        kind: 'practice',
        text: 'Hallá $\\lim_{x \\to \\infty} \\frac{1}{x}$',
        options: [
          { id: 'a', text: '$1$' },
          { id: 'b', text: '$0$' },
          { id: 'c', text: '$\\infty$' },
          { id: 'd', text: 'No existe' },
        ],
        correct: 'b',
        explanation: 'El denominador crece sin límite, así que el cociente tiende a 0.',
      },
    ],
  },
  {
    id: 'fis-prueba-1',
    subjectId: 'fisica',
    title: 'Prueba 1 · 1.er parcial',
    durationMinutes: 60,
    status: 'ready',
    questions: [
      {
        id: 'q1',
        topic: 'T1 · Cinemática',
        kind: 'theory',
        text: 'En un MRU la aceleración es...',
        options: [
          { id: 'a', text: 'constante y distinta de cero' },
          { id: 'b', text: 'nula' },
        ],
        correct: 'b',
        explanation: 'Velocidad constante implica aceleración nula.',
      },
    ],
  },
]

export const seed = { teachers, students, notEnrolled, subjects, exams }

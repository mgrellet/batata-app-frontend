import type { Subject } from '../types'

interface Person {
  email: string
  name: string
}

interface SeedSubject extends Subject {
  teacherEmail: string
  studentEmails: string[]
}

const teachers: Person[] = [{ email: 'jose.m@example.com', name: 'José M.' }]

const students: Person[] = [
  { email: 'santiago.paz@example.com', name: 'Santiago Paz' },
  { email: 'camila.rojas@example.com', name: 'Camila Rojas' },
  { email: 'mateo.benitez@example.com', name: 'Mateo Benítez' },
]

/** Valid Google accounts that are not in the lists above: they must see "not enrolled". */
const notEnrolled: Person[] = [{ email: 'valeria.gomez@example.com', name: 'Valeria Gómez' }]

const subject = (id: string, name: string, studentEmails: string[]): SeedSubject => ({
  id,
  name,
  teacherName: teachers[0].name,
  teacherEmail: teachers[0].email,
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
]

export const seed = { teachers, students, notEnrolled, subjects }

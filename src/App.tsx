import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import type { Role } from '@/api'
import BankPage from '@/pages/BankPage'
import ExamBuilderPage from '@/pages/ExamBuilderPage'
import ExamPage from '@/pages/ExamPage'
import ImportPage from '@/pages/ImportPage'
import LiveExamPage from '@/pages/LiveExamPage'
import LoginPage from '@/pages/LoginPage'
import NotEnrolledPage from '@/pages/NotEnrolledPage'
import QuestionEditorPage from '@/pages/QuestionEditorPage'
import ResultPage from '@/pages/ResultPage'
import TeacherShell from '@/pages/TeacherShell'
import StudentHomePage from '@/pages/StudentHomePage'
import StudentSubjectPage from '@/pages/StudentSubjectPage'
import TeacherExamsPage from '@/pages/TeacherExamsPage'
import TeacherSubjectsPage from '@/pages/TeacherSubjectsPage'
import { roleHome, useSession } from '@/session-context'
import { SessionProvider } from './SessionProvider'

/** Renders the page only for the given role; anyone else goes to where they belong. */
function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { session, loading } = useSession()
  if (loading) return null
  if (!session) return <Navigate to="/login" replace />
  if (session.role !== role) return <Navigate to={roleHome[session.role]} replace />
  return children
}

function Home() {
  const { session, loading } = useSession()
  if (loading) return null
  return <Navigate to={session ? roleHome[session.role] : '/login'} replace />
}

export default function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/alumno"
          element={
            <RequireRole role="student">
              <StudentHomePage />
            </RequireRole>
          }
        />
        <Route
          path="/alumno/materia/:subjectId"
          element={
            <RequireRole role="student">
              <StudentSubjectPage />
            </RequireRole>
          }
        />
        <Route
          path="/alumno/examen/:examId"
          element={
            <RequireRole role="student">
              <ExamPage />
            </RequireRole>
          }
        />
        <Route
          path="/alumno/examen/:examId/nota"
          element={
            <RequireRole role="student">
              <ResultPage />
            </RequireRole>
          }
        />
        <Route
          element={
            <RequireRole role="teacher">
              <TeacherShell />
            </RequireRole>
          }
        >
          <Route path="/docente" element={<TeacherSubjectsPage />} />
          <Route path="/docente/materia/:subjectId" element={<TeacherExamsPage />} />
          <Route path="/docente/materia/:subjectId/banco" element={<BankPage />} />
          <Route path="/docente/materia/:subjectId/banco/nueva" element={<QuestionEditorPage />} />
          <Route path="/docente/materia/:subjectId/banco/importar" element={<ImportPage />} />
          <Route path="/docente/materia/:subjectId/banco/:questionId" element={<QuestionEditorPage />} />
          <Route path="/docente/materia/:subjectId/examen/nuevo" element={<ExamBuilderPage />} />
          <Route path="/docente/materia/:subjectId/examen/:examId" element={<ExamBuilderPage />} />
          <Route path="/docente/examen/:examId" element={<LiveExamPage />} />
        </Route>
        <Route
          path="/no-inscripto"
          element={
            <RequireRole role="none">
              <NotEnrolledPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<Home />} />
      </Routes>
    </SessionProvider>
  )
}

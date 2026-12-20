import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import type { Role } from '@/api'
import ExamPage from '@/pages/ExamPage'
import LiveExamPage from '@/pages/LiveExamPage'
import LoginPage from '@/pages/LoginPage'
import NotEnrolledPage from '@/pages/NotEnrolledPage'
import ResultPage from '@/pages/ResultPage'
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
          path="/alumno/prueba/:examId"
          element={
            <RequireRole role="student">
              <ExamPage />
            </RequireRole>
          }
        />
        <Route
          path="/alumno/prueba/:examId/nota"
          element={
            <RequireRole role="student">
              <ResultPage />
            </RequireRole>
          }
        />
        <Route
          path="/docente"
          element={
            <RequireRole role="teacher">
              <TeacherSubjectsPage />
            </RequireRole>
          }
        />
        <Route
          path="/docente/materia/:subjectId"
          element={
            <RequireRole role="teacher">
              <TeacherExamsPage />
            </RequireRole>
          }
        />
        <Route
          path="/docente/prueba/:examId"
          element={
            <RequireRole role="teacher">
              <LiveExamPage />
            </RequireRole>
          }
        />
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

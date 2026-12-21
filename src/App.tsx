import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import type { Role } from '@/api'
import LoginPage from '@/pages/LoginPage'
import NotEnrolledPage from '@/pages/NotEnrolledPage'
import { roleHome, useSession } from '@/session-context'
import { SessionProvider } from './SessionProvider'

/** Each screen is downloaded when it is first visited, so signing in does not cost the whole app. */
const BankPage = lazy(() => import('@/pages/BankPage'))
const ExamBuilderPage = lazy(() => import('@/pages/ExamBuilderPage'))
const ExamPage = lazy(() => import('@/pages/ExamPage'))
const ImportPage = lazy(() => import('@/pages/ImportPage'))
const LiveExamPage = lazy(() => import('@/pages/LiveExamPage'))
const QuestionEditorPage = lazy(() => import('@/pages/QuestionEditorPage'))
const ResultPage = lazy(() => import('@/pages/ResultPage'))
const StandingsPage = lazy(() => import('@/pages/StandingsPage'))
const TeacherShell = lazy(() => import('@/pages/TeacherShell'))
const StudentHomePage = lazy(() => import('@/pages/StudentHomePage'))
const StudentSubjectPage = lazy(() => import('@/pages/StudentSubjectPage'))
const TeacherExamsPage = lazy(() => import('@/pages/TeacherExamsPage'))
const TeacherSubjectsPage = lazy(() => import('@/pages/TeacherSubjectsPage'))

/** Renders the page only for the given role; anyone else goes to where they belong. */
function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { session, loading } = useSession()
  if (loading) return null
  if (!session) return <Navigate to="/login" replace />
  if (session.role !== role) return <Navigate to={roleHome[session.role]} replace />
  return children
}

function Loading() {
  return <main className="ei-page"><p role="status">Cargando…</p></main>
}

function Home() {
  const { session, loading } = useSession()
  if (loading) return null
  return <Navigate to={session ? roleHome[session.role] : '/login'} replace />
}

export default function App() {
  return (
    <SessionProvider>
      <Suspense fallback={<Loading />}>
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
            <Route path="/docente/materia/:subjectId/posiciones" element={<StandingsPage />} />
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
      </Suspense>
    </SessionProvider>
  )
}

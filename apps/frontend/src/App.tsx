import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/app-layout';
import { RedirectHome, RequireAuth, RequireRole } from '@/components/layout/guards';

const LoginPage = lazy(() => import('@/pages/auth/login-page'));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/forgot-password-page'));
const ResetPasswordPage = lazy(() => import('@/pages/auth/reset-password-page'));
const ChangePasswordPage = lazy(() => import('@/pages/auth/change-password-page'));
const AdminDashboardPage = lazy(() => import('@/pages/admin/dashboard-page'));
const LiveMonitoringPage = lazy(() => import('@/pages/admin/live-monitoring-page'));
const MissedLecturesPage = lazy(() => import('@/pages/admin/missed-lectures-page'));
const AdminCorrectionsPage = lazy(() => import('@/pages/admin/corrections-page'));
const TeacherDashboardPage = lazy(() => import('@/pages/teacher/dashboard-page'));
const TeacherTimetablePage = lazy(() => import('@/pages/teacher/timetable-page'));
const TeacherAttendancePage = lazy(() => import('@/pages/teacher/attendance-page'));
const TeacherCorrectionsPage = lazy(() => import('@/pages/teacher/corrections-page'));
const SchedulesPage = lazy(() => import('@/pages/schedules-page'));
const TeachersPage = lazy(() => import('@/pages/teachers-page'));
const AcademicsPage = lazy(() => import('@/pages/academics-page'));
const CampusesPage = lazy(() => import('@/pages/campuses-page'));
const SubstitutesPage = lazy(() => import('@/pages/substitutes-page'));
const ReportsPage = lazy(() => import('@/pages/reports-page'));
const SettingsPage = lazy(() => import('@/pages/settings-page'));
const NotificationsPage = lazy(() => import('@/pages/notifications-page'));
const StaffDashboardPage = lazy(() => import('@/pages/staff/dashboard-page'));
const StaffPage = lazy(() => import('@/pages/staff/staff-page'));
const StaffReportsPage = lazy(() => import('@/pages/staff/reports-page'));
const NotFoundPage = lazy(() => import('@/pages/not-found-page'));

export default function App() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500 dark:text-slate-400 dark:text-slate-500">Loading…</div>}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<RequireAuth />}>
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route element={<AppLayout />}>
            <Route index element={<RedirectHome />} />
            <Route path="notifications" element={<NotificationsPage />} />

            <Route element={<RequireRole roles={['SUPER_ADMIN', 'ADMIN']} />}>
              <Route path="admin" element={<AdminDashboardPage />} />
              <Route path="admin/monitoring" element={<LiveMonitoringPage />} />
              <Route path="admin/missed" element={<MissedLecturesPage />} />
              <Route path="admin/corrections" element={<AdminCorrectionsPage />} />
              <Route path="schedules" element={<SchedulesPage />} />
              <Route path="teachers" element={<TeachersPage />} />
              <Route path="admin/staff" element={<StaffPage />} />
              <Route path="academics" element={<AcademicsPage />} />
              <Route path="campuses" element={<CampusesPage />} />
              <Route path="substitutes" element={<SubstitutesPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="reports/staff" element={<StaffReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route element={<RequireRole roles={['STAFF']} />}>
              <Route path="staff" element={<StaffDashboardPage />} />
            </Route>

            <Route element={<RequireRole roles={['TEACHER']} />}>
              <Route path="teacher" element={<TeacherDashboardPage />} />
              <Route path="teacher/timetable" element={<TeacherTimetablePage />} />
              <Route path="teacher/attendance" element={<TeacherAttendancePage />} />
              <Route path="teacher/history" element={<Navigate to="/teacher/attendance" replace />} />
              <Route path="teacher/corrections" element={<TeacherCorrectionsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

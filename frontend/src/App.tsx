import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './app/AppContext';
import { AppShell } from './components/layout/AppShell';
import { AllRemindersPage } from './pages/AllRemindersPage';
import { CalendarConnectPage } from './pages/CalendarConnectPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ConfirmReminderPage } from './pages/ConfirmReminderPage';
import { DashboardPage } from './pages/DashboardPage';
import { ManualCreatePage } from './pages/ManualCreatePage';
import { ReminderDetailPage } from './pages/ReminderDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { SignInPage } from './pages/SignInPage';
import { UpcomingRemindersPage } from './pages/UpcomingRemindersPage';
import { VoiceCreatePage } from './pages/VoiceCreatePage';
import { WelcomePage } from './pages/WelcomePage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<WelcomePage />} />
      <Route path="/signin" element={<SignInPage />} />

      <Route element={<AppShell />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/create/voice" element={<VoiceCreatePage />} />
        <Route path="/create/manual" element={<ManualCreatePage />} />
        <Route path="/create/confirm" element={<ConfirmReminderPage />} />
        <Route path="/reminders" element={<AllRemindersPage />} />
        <Route path="/reminders/:id" element={<ReminderDetailPage />} />
        <Route path="/upcoming" element={<UpcomingRemindersPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/calendar" element={<CalendarConnectPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

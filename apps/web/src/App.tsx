/**
 * What: which page shows for which URL.
 *   Nobody signed in -> the sign-in page, whatever the URL.
 *   Analyst          -> /chat only.
 *   Admin            -> also the Training Studio and Admin pages.
 *   Any other URL    -> /chat.
 * The sidebar links for these routes come from lib/nav.ts. The API checks
 * the role again on every call, so hiding a route here is only for comfort.
 */
import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { useAuth } from './lib/auth';
import { ActivityPage, AnswersPage, OverviewPage } from './features/admin';
import { LoginPage } from './features/auth';
import { ChatPage } from './features/chat';
import { DataPage } from './features/data';
import { ExamplesPage } from './features/examples';
import { ModelsPage } from './features/models';
import { TrainingPage } from './features/training';

export default function App() {
  const { user } = useAuth();
  if (!user) return <LoginPage />;
  const admin = user.role === 'admin';

  return (
    <AppShell>
      <Routes>
        <Route path="/chat" element={<ChatPage />} />
        {admin && (
          <>
            <Route path="/studio/data" element={<DataPage />} />
            <Route path="/studio/examples" element={<ExamplesPage />} />
            <Route path="/studio/training" element={<TrainingPage />} />
            <Route path="/studio/models" element={<ModelsPage />} />
            <Route path="/admin/overview" element={<OverviewPage />} />
            <Route path="/admin/answers" element={<AnswersPage />} />
            <Route path="/admin/activity" element={<ActivityPage />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/chat" replace />} />
      </Routes>
    </AppShell>
  );
}

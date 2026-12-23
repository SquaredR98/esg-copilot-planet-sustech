import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { useAuth } from './lib/auth';
import ActivityPage from './pages/admin/Activity';
import OverviewPage from './pages/admin/Overview';
import { ChatPage } from './features/chat';
import LoginPage from './pages/Login';
import { DataPage } from './features/data';
import { ExamplesPage } from './features/examples';
import ModelsPage from './pages/studio/Models';
import TrainingPage from './pages/studio/Training';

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
            <Route path="/admin/activity" element={<ActivityPage />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/chat" replace />} />
      </Routes>
    </AppShell>
  );
}

import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { useAuthStore } from './store/authStore';
import { ProtectedRoute } from './components/shared/ProtectedRoute';
import { Toasts } from './components/shared/Toasts';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { DashboardPage } from './pages/DashboardPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { LinkNotFoundPage } from './pages/LinkNotFoundPage';
import { LinkExpiredPage } from './pages/LinkExpiredPage';
import { UnlockPage } from './pages/UnlockPage';
import { ProfilePage } from './pages/ProfilePage';

const AppRoutes = () => {
  const { checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/link-not-found" element={<LinkNotFoundPage />} />
      <Route path="/link-expired" element={<LinkExpiredPage />} />
      <Route path="/unlock/:shortCode" element={<UnlockPage />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics/:urlId"
        element={
          <ProtectedRoute>
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toasts />
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;

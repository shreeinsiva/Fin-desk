import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import FinancePage from './pages/FinancePage.jsx';
import ForbiddenPage from './pages/ForbiddenPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MarketingPage from './pages/MarketingPage.jsx';
import OperationsPage from './pages/OperationsPage.jsx';
import { ROLE_DEFAULT_ROUTE } from './utils/roles.js';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/resetpasswordpage.jsx';

function HomeRedirect() {
  const { isAuthenticated, session } = useAuth();
  if (isAuthenticated && session) {
    return <Navigate to={ROLE_DEFAULT_ROUTE[session.role]} replace />;
  }
  return <Navigate to="/login" replace />;
}

function CatchAllRoute() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <ForbiddenPage requestedPath={location.pathname} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route
  path="/forgot-password"
  element={<ForgotPasswordPage />}
/>

<Route
  path="/reset-password"
  element={<ResetPasswordPage />}
/>

            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/marketing"
              element={
                <ProtectedRoute allowedRoles={['admin', 'marketing']}>
                  <MarketingPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/finance"
              element={
                <ProtectedRoute allowedRoles={['admin', 'finance']}>
                  <FinancePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/operations"
              element={
                <ProtectedRoute allowedRoles={['admin', 'operations']}>
                  <OperationsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<CatchAllRoute />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

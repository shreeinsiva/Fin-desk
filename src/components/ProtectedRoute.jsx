import { Navigate, useLocation } from 'react-router-dom';
import { SESSION_EXPIRED_MESSAGE, useAuth } from '../context/AuthContext.jsx';
import { isSessionExpired } from '../utils/authStorage.js';
import ForbiddenPage from '../pages/ForbiddenPage.jsx';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { session } = useAuth();
  const location = useLocation();

  if (!session) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  if (isSessionExpired(session.expiresAt)) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ sessionMessage: SESSION_EXPIRED_MESSAGE }}
      />
    );
  }

  if (!allowedRoles.includes(session.role)) {
    return <ForbiddenPage requestedPath={location.pathname} />;
  }

  return <>{children}</>;
}

import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import Layout from '../components/Layout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_DEFAULT_ROUTE, ROLE_LABELS } from '../utils/roles.js';

export default function ForbiddenPage({ requestedPath }) {
  const { session } = useAuth();
  const homePath = session ? ROLE_DEFAULT_ROUTE[session.role] : '/login';
  const roleLabel = session ? ROLE_LABELS[session.role] : 'your';

  return (
    <Layout title="Access Restricted" hidePageHeading>
      <div
        data-testid="forbidden-page"
        className="mt-8 sm:mt-14 bg-white border border-[#e4e4df] rounded-xl px-6 py-12 sm:py-16 text-center max-w-xl mx-auto"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-700 border border-red-200">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-5 font-mono text-sm font-semibold text-red-700 tabular-nums">
          403 Forbidden
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-stone-950">
          You do not have permission to view this page
        </h1>
        <p className="mt-2.5 text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
          Your current <span className="font-medium text-stone-900">{roleLabel}</span> role
          cannot access{' '}
          <span className="font-mono text-xs text-stone-800">
            {requestedPath || 'this route'}
          </span>
          . Contact an administrator if you need additional workspace permissions.
        </p>
        <div className="mt-7">
          <Link
            to={homePath}
            className="inline-flex items-center justify-center rounded-lg bg-[#0e241e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14352c] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          >
            Return to {roleLabel} Workspace
          </Link>
        </div>
      </div>
    </Layout>
  );
}

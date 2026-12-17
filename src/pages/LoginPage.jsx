import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, Eye, EyeOff, Landmark, Lock } from 'lucide-react';
import { MOCK_ACCOUNTS, USE_MOCK } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_DEFAULT_ROUTE, ROLE_LABELS } from '../utils/roles.js';

const ROLE_DESCRIPTIONS = {
  admin: 'Full ledger, loan approvals & all team tabs',
  marketing: 'Customer outreach directory & cohorts',
  finance: 'Settlement ledger & masked bank accounts',
  operations: 'KYC review queue with masked Aadhaar & PAN',
};

export default function LoginPage() {
  const { isAuthenticated, session, sessionMessage, clearSessionMessage, login } = useAuth();
  const location = useLocation();
  const state = location.state || null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const bannerMessage = state?.sessionMessage || sessionMessage;

  useEffect(() => {
    if (errorMessage && bannerMessage) {
      clearSessionMessage();
    }
  }, [errorMessage, bannerMessage, clearSessionMessage]);

  if (isAuthenticated && session) {
    return <Navigate to={ROLE_DEFAULT_ROUTE[session.role]} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your work email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to sign in. Please check your credentials.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemoCredentials = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-[#f7f7f5] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-[#e4e4df] bg-white overflow-hidden shadow-xs">
          <aside className="lg:col-span-5 bg-[#0e241e] text-stone-100 p-7 sm:p-9 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-400/25 text-emerald-300">
                  <Landmark className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="font-display text-xl font-bold tracking-tight text-white">
                  FinDesk
                </span>
              </div>

             <h2 className="mt-8 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-snug">
  A smarter way to manage financial operations.
</h2>

<p className="mt-3 text-sm text-emerald-100/75 leading-relaxed">
  Bring lending, customer management, financial transactions, and
  compliance together in one intelligent workspace.
</p>

<div className="mt-8 space-y-5">

  <div className="flex items-start gap-3">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
      01
    </div>
    <div>
      <p className="text-sm font-semibold text-white">
        Lending & Treasury
      </p>
      <p className="mt-1 text-xs text-emerald-100/65">
        Monitor loan portfolios, approvals and financial performance.
      </p>
    </div>
  </div>

  <div className="flex items-start gap-3">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
      02
    </div>
    <div>
      <p className="text-sm font-semibold text-white">
        Customer Engagement
      </p>
      <p className="mt-1 text-xs text-emerald-100/65">
        Manage customer profiles and marketing relationships.
      </p>
    </div>
  </div>

  <div className="flex items-start gap-3">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
      03
    </div>
    <div>
      <p className="text-sm font-semibold text-white">
        Finance & Compliance
      </p>
      <p className="mt-1 text-xs text-emerald-100/65">
        Track transactions and manage KYC verification.
      </p>
    </div>
  </div>

</div>

              {USE_MOCK && (
                <div className="mt-7">
                  <p className="text-xs font-medium text-emerald-200/80 mb-3">
                    Quick-fill a demo role account:
                  </p>
                  <div className="space-y-2">
                    {MOCK_ACCOUNTS.map((account) => {
                      const isSelected =
                        email.trim().toLowerCase() === account.email.toLowerCase();
                      return (
                        <button
                          key={account.role}
                          type="button"
                          onClick={() =>
                            applyDemoCredentials(account.email, account.password)
                          }
                          className={`w-full text-left rounded-lg border px-3.5 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                            isSelected
                              ? 'border-emerald-400/60 bg-white/12'
                              : 'border-white/10 bg-white/4 hover:bg-white/9 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-white">
                              {ROLE_LABELS[account.role]}
                            </span>
                            <span className="flex items-center gap-1 text-xs text-emerald-200/80">
                              <span>{account.name}</span>
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-emerald-100/65">
                            {ROLE_DESCRIPTIONS[account.role]}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

           <div className="mt-8 pt-5 border-t border-white/10">
  <p className="text-sm font-semibold text-emerald-100/90">
    One platform. Four specialized workspaces.
  </p>
  <p className="mt-1 text-xs text-emerald-100/50">
    FinDesk · Financial Operations Platform
  </p>
</div>
          </aside>

          <section
            aria-labelledby="login-heading"
            className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-center"
          >
            <div className="max-w-md w-full mx-auto">
              <div className="mb-7">
                <h1
                  id="login-heading"
                  className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-stone-950"
                >
                  Sign in to FinDesk
                </h1>
                <p className="mt-1.5 text-sm text-stone-600">
                  Enter your internal credentials to continue to your authorized team console.
                </p>
              </div>

              {bannerMessage && (
                <div
                  role="alert"
                  data-testid="session-expired-banner"
                  className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>{bannerMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  data-testid="login-error-banner"
                  className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-medium text-stone-700 mb-1.5"
                  >
                    Work Email
                  </label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@findesk.internal"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-stone-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-lg border border-stone-300 bg-white pl-3.5 pr-11 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-stone-500 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-emerald-700 rounded-r-lg"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="flex justify-end -mt-2">
  <Link
    to="/forgot-password"
    className="text-sm font-medium text-emerald-800 hover:text-emerald-950 hover:underline"
  >
    Forgot password?
  </Link>
</div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-[#0e241e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14352c] disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
                </button>
              </form>

              <p className="mt-6 text-xs text-stone-500">
                Sessions expire automatically 24 hours after login and are cleared from memory and session storage on logout.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

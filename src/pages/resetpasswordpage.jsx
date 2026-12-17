
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { submitPasswordReset } from '../api.js';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();

  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();

    setError('');
    setMessage('');

    if (!token) {
      setError('Reset link is missing. Please request a new link.');
      return;
    }

    if (password.length < 12) {
      setError('Password must contain at least 12 characters.');
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError('Password must not exceed 72 UTF-8 bytes.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const result = await submitPasswordReset({
        token,
        password,
      });

      setMessage(
        result?.message || 'Password reset successfully.'
      );

      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message || 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#f7f7f5] px-4">
      <section className="w-full max-w-md rounded-xl bg-white p-7 shadow-sm border border-stone-200">
        <h1 className="text-2xl font-bold text-stone-950">
          Reset Password
        </h1>

        <p className="mt-2 text-sm text-stone-600">
          Enter your new password and confirm it below.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-sm font-medium text-stone-700"
            >
              New password
            </label>

            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={12}
              required
              className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1 block text-sm font-medium text-stone-700"
            >
              Confirm new password
            </label>

            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              minLength={12}
              required
              className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {message && (
            <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !token || !!message}
            className="w-full rounded-lg bg-[#0e241e] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? 'Updating password...' : 'Reset Password'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link
            to="/login"
            className="text-sm font-medium text-emerald-800 hover:underline"
          >
            Back to Login
          </Link>
        </div>
      </section>
    </main>
  );
}

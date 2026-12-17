
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../api.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const result = await requestPasswordReset(email);

      setMessage(
        result?.message ||
        'If an account exists, a reset link has been generated. Check your backend terminal.'
      );
    } catch (err) {
      setError(err.message || 'Unable to process your request.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#f7f7f5] px-4">
      <section className="w-full max-w-md rounded-xl bg-white p-7 shadow-sm border border-stone-200">
        <h1 className="text-2xl font-bold text-stone-950">
          Forgot Password?
        </h1>

        <p className="mt-2 text-sm text-stone-600">
          Enter your registered email address to generate a password-reset link.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-medium text-stone-700"
            >
              Registered email address
            </label>

            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email"
              required
              maxLength={254}
              className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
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
            disabled={loading}
            className="w-full rounded-lg bg-[#0e241e] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? 'Generating link...' : 'Generate Reset Link'}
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

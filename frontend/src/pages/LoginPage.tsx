import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Car, Lock, Mail } from 'lucide-react';
import { authApi } from '@/api/endpoints';
import { useAuth } from '@/context/AuthContext';

export function LoginPage() {
  const { setAuthSession } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.login({ identifier: identifier.trim(), password });
      setAuthSession(res.user, res.tokens);
      if (res.user.role === 'seller') navigate('/seller/dashboard');
      else if (res.user.role === 'admin') navigate('/admin/dashboard');
      else navigate('/');
    } catch (err: any) {
      setError(err.message || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl md:grid-cols-2">
        <div className="p-8 sm:p-10">
          <Link to="/" className="mb-8 inline-flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Car className="h-4 w-4" />
            </div>
            <span className="text-lg font-extrabold text-slate-900">CarLelo</span>
          </Link>

          <h1 className="text-2xl font-extrabold text-slate-900">Log in to your Account</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in with your Email or 10-digit Phone Number</p>

          {error && <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">{error}</div>}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">Email or Phone Number</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@example.com or 9876543210"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs font-semibold text-blue-600 hover:underline">
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Log In'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-bold text-blue-600 hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        {/* Branded Blue Visual Panel matching reference Image 3 */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-blue-600 to-indigo-700 p-10 text-white md:flex">
          <div>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">Trusted Used-Car Marketplace</span>
            <h2 className="mt-5 text-3xl font-extrabold leading-tight">
              Find verified cars near you or sell with confidence.
            </h2>
            <p className="mt-3 text-sm text-blue-100">
              One account lets you browse, save favorites, negotiate safely in chat, or switch to Seller anytime from your profile.
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-md">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-200">Security Guarantee</div>
            <div className="mt-1 text-sm font-medium">
              Dual Email & Phone verified accounts with automated ML contact-protection in chat.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

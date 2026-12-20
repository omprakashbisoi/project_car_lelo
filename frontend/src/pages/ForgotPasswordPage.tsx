import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '@/api/endpoints';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'request' | 'verify' | 'confirm'>('request');
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      const res = await authApi.passwordResetRequest(identifier);
      setMsg(res.detail);
      setStep('verify');
    } catch (error: any) {
      setErr(error.message);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      const res = await authApi.passwordResetVerify(identifier, otp);
      setMsg(res.detail);
      setStep('confirm');
    } catch (error: any) {
      setErr(error.message);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await authApi.passwordResetConfirm({
        identifier,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      navigate('/login');
    } catch (error: any) {
      setErr(error.message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <h1 className="text-xl font-extrabold text-slate-900">Reset Password</h1>
        <p className="mt-1 text-xs text-slate-500">Recover your CarLelo account using OTP</p>

        {msg && <div className="mt-4 rounded-xl bg-blue-50 px-3.5 py-2 text-xs text-blue-800">{msg}</div>}
        {err && <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">{err}</div>}

        {step === 'request' && (
          <form onSubmit={handleRequest} className="mt-5 space-y-4">
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Registered Email or Phone"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <button type="submit" className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white">
              Send Reset OTP
            </button>
          </form>
        )}

        {step === 'verify' && (
          <form onSubmit={handleVerify} className="mt-5 space-y-4">
            <input
              type="text"
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="6-digit OTP"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-center text-lg font-bold tracking-widest"
            />
            <button type="submit" className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white">
              Verify OTP
            </button>
          </form>
        )}

        {step === 'confirm' && (
          <form onSubmit={handleConfirm} className="mt-5 space-y-4">
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm New Password"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <button type="submit" className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white">
              Update Password
            </button>
          </form>
        )}

        <div className="mt-6 text-center text-xs">
          <Link to="/login" className="font-bold text-blue-600 hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

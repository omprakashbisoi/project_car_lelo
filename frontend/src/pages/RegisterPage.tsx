import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Car, CheckCircle2 } from 'lucide-react';
import { authApi } from '@/api/endpoints';
import { useAuth } from '@/context/AuthContext';

type Step = 'start' | 'verify_primary' | 'add_secondary' | 'verify_secondary' | 'complete';

export function RegisterPage() {
  const { setAuthSession } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>('start');
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [channel, setChannel] = useState<'email' | 'phone'>('email');
  const [primaryValue, setPrimaryValue] = useState('');
  const [flowToken, setFlowToken] = useState('');
  const [primaryOtp, setPrimaryOtp] = useState('');
  const [nextRequired, setNextRequired] = useState<'email' | 'phone'>('phone');
  const [secondaryValue, setSecondaryValue] = useState('');
  const [secondaryOtp, setSecondaryOtp] = useState('');

  const [username, setUsername] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('22');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const formatOtpMessage = (res: {
    detail: string;
    dev_sms_otp?: string;
    dev_email_otp?: string;
    email_warning?: string;
  }) => {
    if (res.dev_sms_otp) return `${res.detail} (Dev SMS OTP: ${res.dev_sms_otp})`;
    if (res.dev_email_otp) {
      return `${res.email_warning || 'SMTP email blocked.'} (Dev Email OTP: ${res.dev_email_otp})`;
    }
    return res.detail;
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.registerStart({ channel, value: primaryValue.trim(), role });
      setFlowToken(res.flow_token);
      setInfo(formatOtpMessage(res));
      setStep('verify_primary');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPrimary = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.verifyPrimaryOtp({ flow_token: flowToken, otp: primaryOtp.trim() });
      setNextRequired(res.next_required_channel);
      setInfo(res.detail);
      setStep('add_secondary');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddSecondary = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.addSecondary({ flow_token: flowToken, value: secondaryValue.trim() });
      setInfo(formatOtpMessage(res));
      setStep('verify_secondary');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySecondary = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.verifySecondaryOtp({ flow_token: flowToken, otp: secondaryOtp.trim() });
      setInfo(res.detail);
      setStep('complete');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.completeRegistration({
        flow_token: flowToken,
        username: username.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        age: Number(age),
        password,
        confirm_password: confirmPassword,
      });
      setAuthSession(res.user, res.tokens);
      navigate(res.user.role === 'seller' ? '/seller/dashboard' : '/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl md:grid-cols-2">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-blue-600 to-indigo-700 p-10 text-white md:flex">
          <div>
            <Link to="/" className="mb-8 inline-flex items-center gap-2 text-white">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20">
                <Car className="h-4 w-4" />
              </div>
              <span className="text-lg font-extrabold">CarLelo</span>
            </Link>
            <h2 className="mt-4 text-3xl font-extrabold">Join CarLelo Today</h2>
            <p className="mt-2 text-sm text-blue-100">
              Start with either your Email or Phone Number — both are verified to protect every buyer and seller.
            </p>
          </div>
          <div className="space-y-3 text-sm">
            {['Choose Buyer or Seller (switch anytime in Profile)', 'Dual Email & Phone OTP verification', 'Instant access to verified listings & chat'].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-8 sm:p-10">
          <h1 className="text-2xl font-extrabold text-slate-900">Create Account</h1>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-blue-600">
            Step {['start', 'verify_primary', 'add_secondary', 'verify_secondary', 'complete'].indexOf(step) + 1} of 5
          </p>

          {info && <div className="mt-3 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-800">{info}</div>}
          {error && <div className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">{error}</div>}

          {step === 'start' && (
            <form onSubmit={handleStart} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">I want to join as</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['buyer', 'seller'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`rounded-xl border py-2.5 text-sm font-bold capitalize ${
                        role === r ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Start verification with</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['email', 'phone'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setChannel(c);
                        setPrimaryValue('');
                      }}
                      className={`rounded-xl border py-2 text-xs font-bold uppercase ${
                        channel === c ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  {channel === 'email' ? 'Email Address' : '10-Digit Phone Number'}
                </label>
                <input
                  type={channel === 'email' ? 'email' : 'tel'}
                  required
                  value={primaryValue}
                  onChange={(e) => setPrimaryValue(e.target.value)}
                  placeholder={channel === 'email' ? 'you@example.com' : '9876543210'}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white hover:bg-blue-700"
              >
                {loading ? 'Sending OTP...' : 'Send Verification OTP'}
              </button>
            </form>
          )}

          {step === 'verify_primary' && (
            <form onSubmit={handleVerifyPrimary} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Enter 6-digit OTP</label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={primaryOtp}
                  onChange={(e) => setPrimaryOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-center text-lg font-bold tracking-widest focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button type="submit" disabled={loading} className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white">
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
            </form>
          )}

          {step === 'add_secondary' && (
            <form onSubmit={handleAddSecondary} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Required: Enter your {nextRequired === 'email' ? 'Email Address' : '10-Digit Phone Number'}
                </label>
                <input
                  type={nextRequired === 'email' ? 'email' : 'tel'}
                  required
                  value={secondaryValue}
                  onChange={(e) => setSecondaryValue(e.target.value)}
                  placeholder={nextRequired === 'email' ? 'you@example.com' : '9876543210'}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button type="submit" disabled={loading} className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white">
                {loading ? 'Sending OTP...' : `Verify ${nextRequired}`}
              </button>
            </form>
          )}

          {step === 'verify_secondary' && (
            <form onSubmit={handleVerifySecondary} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Enter Secondary 6-digit OTP</label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={secondaryOtp}
                  onChange={(e) => setSecondaryOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-center text-lg font-bold tracking-widest focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button type="submit" disabled={loading} className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white">
                {loading ? 'Verifying...' : 'Confirm & Continue'}
              </button>
            </form>
          )}

          {step === 'complete' && (
            <form onSubmit={handleComplete} className="mt-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First Name"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last Name"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username"
                  className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={18}
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Age"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create Password"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm Password"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button type="submit" disabled={loading} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700">
                {loading ? 'Creating Account...' : 'Complete Registration'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-slate-500">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-blue-600 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

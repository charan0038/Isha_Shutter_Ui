import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  MailCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { getApiError } from '../api/client';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'forgot'>('login');

  // Login state
  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [loggedInAnim, setLoggedInAnim] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState<number>(() => {
    const raw = Number(localStorage.getItem('isha_login_attempts') || '0');
    return Number.isFinite(raw) ? raw : 0;
  });
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(() => {
    const waitUntil = Number(localStorage.getItem('isha_login_wait_until') || '0');
    const diff = Math.ceil((waitUntil - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  });

  useEffect(() => {
    if (cooldownSeconds <= 0) {
      localStorage.removeItem('isha_login_wait_until');
      return;
    }
    const timer = window.setInterval(() => {
      const waitUntil = Number(localStorage.getItem('isha_login_wait_until') || '0');
      const diff = Math.ceil((waitUntil - Date.now()) / 1000);
      if (diff <= 0) {
        setCooldownSeconds(0);
        setFailedAttempts(0);
        localStorage.removeItem('isha_login_wait_until');
        localStorage.removeItem('isha_login_attempts');
        setError('');
      } else {
        setCooldownSeconds(diff);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  // Forgot Password state
  const [fpUserName, setFpUserName] = useState('');
  const [fpContact, setFpContact] = useState('');
  const [fpNewPassword, setFpNewPassword] = useState('');
  const [fpConfirmPassword, setFpConfirmPassword] = useState('');
  const [fpError, setFpError] = useState('');
  const [fpSuccess, setFpSuccess] = useState('');
  const [fpSubmitting, setFpSubmitting] = useState(false);

  const startCooldown = (seconds: number) => {
    const secs = Math.max(1, seconds);
    const waitUntil = Date.now() + secs * 1000;
    localStorage.setItem('isha_login_wait_until', String(waitUntil));
    localStorage.removeItem('isha_login_attempts');
    setFailedAttempts(0);
    setCooldownSeconds(secs);
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || loggedInAnim || cooldownSeconds > 0) return;
    setError('');
    setSubmitting(true);
    try {
      await login(userName.trim(), password);
      localStorage.removeItem('isha_login_attempts');
      localStorage.removeItem('isha_login_wait_until');
      setFailedAttempts(0);
      setCooldownSeconds(0);
      setLoggedInAnim(true);
      setTimeout(() => {
        navigate('/');
      }, 700);
    } catch (err) {
      let retryAfter = 0;
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as { retryAfterSeconds?: number } | undefined;
        if (typeof data?.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          retryAfter = data.retryAfterSeconds;
        }
      }

      if (retryAfter > 0) {
        startCooldown(retryAfter);
        setError('');
      } else {
        const nextAttempts = failedAttempts + 1;
        if (nextAttempts >= 5) {
          startCooldown(30);
          setError('');
        } else {
          localStorage.setItem('isha_login_attempts', String(nextAttempts));
          setFailedAttempts(nextAttempts);
          setError(getApiError(err, 'Invalid username or password'));
        }
      }
      setShakeKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError('');
    setFpSuccess('');
    if (fpNewPassword !== fpConfirmPassword) {
      setFpError('Passwords do not match.');
      setShakeKey((k) => k + 1);
      return;
    }
    setFpSubmitting(true);
    try {
      const { data } = await api.post<{ message: string }>('/auth/forgot-password', {
        userName: fpUserName.trim(),
        contact: fpContact.trim(),
        newPassword: fpNewPassword,
      });
      setFpSuccess(data.message || 'Password reset successful.');
      setFpNewPassword('');
      setFpConfirmPassword('');
      setTimeout(() => {
        setMode('login');
        setUserName(fpUserName.trim());
        setPassword('');
        setFpSuccess('');
      }, 1500);
    } catch (err) {
      setFpError(getApiError(err, 'Unable to reset password'));
      setShakeKey((k) => k + 1);
    } finally {
      setFpSubmitting(false);
    }
  };

  const switchToForgot = () => {
    setError('');
    setFpError('');
    setFpSuccess('');
    setFpUserName(userName);
    setMode('forgot');
  };

  const switchToLogin = () => {
    setFpError('');
    setFpSuccess('');
    setMode('login');
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 animate-gradient-bg flex items-center justify-center p-4">
      {/* Smooth ambient glowing orbs (no background lines) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-amber-500/20 blur-3xl animate-float-orb"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 w-[28rem] h-[28rem] rounded-full bg-blue-500/25 blur-3xl animate-float-orb"
        style={{ animationDelay: '-4s' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[34rem] h-[34rem] rounded-full bg-amber-400/5 blur-3xl"
      />

      {/* Login / Forgot Card */}
      <div
        key={shakeKey}
        className={`relative w-full max-w-md bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl overflow-hidden border border-white/15 animate-fade-in-up ${
          error || fpError ? 'animate-shake' : ''
        }`}
      >
        {/* Success Shutter-Lift Transition Overlay */}
        {loggedInAnim && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950 text-white">
            <div className="absolute inset-0 bg-gradient-to-b from-amber-500/20 via-slate-900 to-slate-950 animate-shutter-lift" />
            <div className="relative z-10 flex flex-col items-center text-center px-6 animate-pop-check">
              <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-xl mb-4">
                <img src="/logo.jpg" alt="Isha Shutters" className="w-full h-full object-contain" />
              </div>
              <div className="inline-flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                Signed In Successfully
              </div>
              <div className="text-xs text-slate-400 mt-1">Opening workspace...</div>
            </div>
          </div>
        )}

        {/* Brand Header */}
        <div className="relative overflow-hidden bg-gradient-to-b from-slate-900 to-slate-950 px-8 py-6 text-center border-b border-amber-500/30">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-32 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer"
          />
          <div className="relative w-24 h-24 rounded-2xl bg-white p-1.5 mx-auto ring-2 ring-amber-400/60 animate-logo-float">
            <img
              src="/logo.jpg"
              alt="Isha Shutters Logo"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <h1 className="mt-3.5 text-xl font-extrabold text-white tracking-wider">ISHA SHUTTERS</h1>
          <p className="text-[11px] uppercase tracking-widest text-amber-400/90 font-semibold mt-1">
            All Type of Rolling Shutter Fabricator
          </p>
        </div>

        {mode === 'login' ? (
          <form key="login-form" onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4 animate-fade-in-up">
            {(cooldownSeconds > 0 || error) && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
                {cooldownSeconds > 0
                  ? `Incorrect password entered 5 times. Please try again in ${cooldownSeconds}s.`
                  : error}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Username</label>
              <div className="relative group">
                <UserIcon className="w-4 h-4 text-slate-400 group-focus-within:text-amber-600 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white transition-all focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25 focus:outline-none"
                  placeholder="Enter your username"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative group">
                <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-amber-600 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  disabled={cooldownSeconds > 0 || submitting || loggedInAnim}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm bg-white transition-all focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                  placeholder={cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s to enter password` : 'Enter your password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Forgot Password link above Sign In button */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={switchToForgot}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting || loggedInAnim || cooldownSeconds > 0}
              className="relative overflow-hidden w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-slate-900 via-blue-900 to-slate-900 hover:from-blue-700 hover:to-blue-600 text-white font-semibold text-sm shadow-md hover:shadow-lg transition-all duration-200 active:scale-[0.99] disabled:opacity-65 flex items-center justify-center gap-2"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer"
              />
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  Signing in...
                </>
              ) : cooldownSeconds > 0 ? (
                `Please wait ${cooldownSeconds}s`
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        ) : (
          <form key="forgot-form" onSubmit={handleForgotSubmit} className="p-6 sm:p-8 space-y-4 animate-fade-in-up">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-600" /> Reset Password
              </h2>
              <button
                type="button"
                onClick={switchToLogin}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </button>
            </div>

            {fpError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {fpError}
              </div>
            )}
            {fpSuccess && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                {fpSuccess}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fpUserName}
                  onChange={(e) => setFpUserName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25 focus:outline-none"
                  placeholder="Enter your username"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registered Mobile or Email *
              </label>
              <div className="relative">
                <MailCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fpContact}
                  onChange={(e) => setFpContact(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25 focus:outline-none"
                  placeholder="Registered phone or email"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={fpNewPassword}
                  onChange={(e) => setFpNewPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25 focus:outline-none"
                  placeholder="Min 6 chars"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={fpConfirmPassword}
                  onChange={(e) => setFpConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25 focus:outline-none"
                  placeholder="Repeat password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={fpSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md transition-all disabled:opacity-65 flex items-center justify-center gap-2"
            >
              {fpSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Resetting...
                </>
              ) : (
                'Reset Password'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

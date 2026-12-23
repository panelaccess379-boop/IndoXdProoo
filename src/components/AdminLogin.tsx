import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Shield,
  User,
} from 'lucide-react';
import { AdminAccount } from '../types/vpn';
import { signInAdminWithFirebase } from '../lib/firestoreSync';

interface AdminLoginProps {
  onSuccess: (admin: AdminAccount) => void;
  onBackToSite: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onSuccess,
  onBackToSite,
}) => {
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanId = adminId.trim();
    if (!cleanId) {
      setError('Please enter your Admin ID.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signInAdminWithFirebase(cleanId, password);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSuccess(result.admin);
    } catch {
      setError('Unable to sign in right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-[#06040a] px-4 py-8 sm:px-6">
      <div className="relative w-full max-w-md rounded-2xl border border-violet-500/20 bg-[#0b0814] p-6 shadow-[0_0_55px_rgba(124,58,237,0.16),0_28px_70px_rgba(0,0,0,0.85)] sm:p-8">
        <div
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/60 to-transparent"
          aria-hidden="true"
        />

        {/* IndoXDPro Admin Logo */}
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/35 bg-[#1b0f35] shadow-[0_0_24px_rgba(139,92,246,0.42)]">
            <Shield
              className="h-7 w-7 text-violet-300"
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-white">
            IndoXDPro Admin
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Sign in with your Admin ID and password to manage VPN entries,
            codes, and payment settings.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {/* Admin ID Input Field */}
          <div>
            <label
              htmlFor="admin-id-input"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Admin ID
            </label>
            <div className="relative flex items-center">
              <User
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-violet-400"
                aria-hidden="true"
              />
              <input
                id="admin-id-input"
                type="text"
                name="adminId"
                autoComplete="username"
                value={adminId}
                onChange={(e) => {
                  setAdminId(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter Admin ID"
                disabled={isSubmitting}
                className="min-h-[46px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-violet-400/70 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-60"
              />
            </div>
          </div>

          {/* Password Input Field + Show/Hide Toggle */}
          <div>
            <label
              htmlFor="admin-password-input"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Password
            </label>
            <div className="relative flex items-center">
              <KeyRound
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-violet-400"
                aria-hidden="true"
              />
              <input
                id="admin-password-input"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter password"
                disabled={isSubmitting}
                className="min-h-[46px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] py-2.5 pl-10 pr-11 text-sm text-white placeholder-slate-500 transition-colors focus:border-violet-400/70 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-violet-300 focus-visible:outline-2 focus-visible:outline-violet-400"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error ? (
            <p
              className="flex items-start gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              role="alert"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </p>
          ) : null}

          {/* Login Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(147,51,234,0.45)] transition-all duration-150 hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-80"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Logging in…
              </>
            ) : (
              <>
                <Shield className="h-4 w-4" aria-hidden="true" />
                Login
              </>
            )}
          </button>

          {/* Back to Website Button */}
          <button
            type="button"
            onClick={onBackToSite}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-[#13101d] px-5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-violet-400/40 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Website
          </button>
        </form>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Shield,
  User,
} from 'lucide-react';
import { AdminAccount } from '../types/vpn';
import {
  hashSecret,
  loadAdminAuthRecords,
  saveStoredValue,
  STORAGE_KEYS,
} from '../utils/storage';

interface AdminLoginProps {
  adminAccounts: AdminAccount[];
  onSetupFirstAdmin: (account: AdminAccount) => void;
  onSuccess: (admin: AdminAccount) => void;
  onBackToSite: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  adminAccounts,
  onSetupFirstAdmin,
  onSuccess,
  onBackToSite,
}) => {
  const isFirstTimeSetup = adminAccounts.length === 0;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = username.trim();
    if (!cleanUser || cleanUser.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);

    try {
      const passwordHash = await hashSecret(`${cleanUser.toLowerCase()}:${password}`);

      if (isFirstTimeSetup) {
        if (password !== confirmPassword) {
          setIsSubmitting(false);
          setError('Passwords do not match.');
          return;
        }

        const newAdmin: AdminAccount = {
          id: `adm-${Date.now()}`,
          adminId: 'ADM-001',
          username: cleanUser,
          role: 'Super Admin',
          active: true,
          createdAt: new Date().toISOString().slice(0, 10),
        };

        const authSave = saveStoredValue(STORAGE_KEYS.adminAuth, [
          {
            adminId: newAdmin.adminId,
            username: cleanUser.toLowerCase(),
            passwordHash,
          },
        ]);

        if (!authSave.ok) {
          setIsSubmitting(false);
          setError(authSave.error || 'Could not save admin credentials.');
          return;
        }

        setIsSubmitting(false);
        onSetupFirstAdmin(newAdmin);
        return;
      }

      // Verify existing admin account against stored SHA-256 hash
      const matchedAccount = adminAccounts.find(
        (acc) =>
          acc.username.toLowerCase() === cleanUser.toLowerCase() ||
          acc.adminId.toLowerCase() === cleanUser.toLowerCase()
      );
      if (!matchedAccount) {
        setIsSubmitting(false);
        setError('Invalid admin ID or password.');
        return;
      }
      if (!matchedAccount.active) {
        setIsSubmitting(false);
        setError('This admin account is currently disabled.');
        return;
      }

      const authRecords = loadAdminAuthRecords();
      const matchedAuth = authRecords.find(
        (rec) =>
          rec.username.toLowerCase() === matchedAccount.username.toLowerCase() ||
          rec.adminId.toLowerCase() === matchedAccount.adminId.toLowerCase()
      );
      const normalizedHash = await hashSecret(
        `${matchedAccount.username.toLowerCase()}:${password}`
      );

      if (!matchedAuth || matchedAuth.passwordHash !== normalizedHash) {
        setIsSubmitting(false);
        setError('Invalid admin ID or password.');
        return;
      }

      setIsSubmitting(false);
      onSuccess(matchedAccount);
    } catch {
      setIsSubmitting(false);
      setError('Authentication failed. Please try again.');
    }
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-[#06040a] px-4 py-8 sm:px-6">
      <div className="relative w-full max-w-md rounded-2xl border border-violet-500/20 bg-[#0b0814] p-6 shadow-[0_0_55px_rgba(124,58,237,0.16),0_28px_70px_rgba(0,0,0,0.85)] sm:p-8">
        <div
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/60 to-transparent"
          aria-hidden="true"
        />

        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/35 bg-[#1b0f35] shadow-[0_0_24px_rgba(139,92,246,0.42)]">
            <Shield className="h-7 w-7 text-violet-300" strokeWidth={2} aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-white">
            {isFirstTimeSetup ? 'Setup IndoXDPro Admin' : 'IndoXDPro Admin'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {isFirstTimeSetup
              ? 'No admin account exists yet. Create your administrator login to begin.'
              : 'Sign in to manage VPN entries, codes, and connection requests.'}
          </p>
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-violet-500/20 bg-[#130d24] px-3.5 py-2.5 text-[11px] leading-relaxed text-violet-200/85">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" aria-hidden="true" />
          <span>
            Sign in with your configured administrator ID and password. Local
            browser storage persists records across reloads with hashed
            credentials.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="admin-username"
              className="mb-1.5 block text-xs font-semibold text-slate-200"
            >
              Admin Username
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter admin username"
                className="min-h-[46px] w-full rounded-xl border border-white/[0.1] bg-[#06040a] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-xs font-semibold text-slate-200"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isFirstTimeSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter password (min 6 chars)"
                className="min-h-[46px] w-full rounded-xl border border-white/[0.1] bg-[#06040a] py-2.5 pl-10 pr-11 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-violet-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {isFirstTimeSetup ? (
            <div>
              <label
                htmlFor="admin-confirm-password"
                className="mb-1.5 block text-xs font-semibold text-slate-200"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="admin-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Re-enter password"
                  className="min-h-[46px] w-full rounded-xl border border-white/[0.1] bg-[#06040a] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-violet-400 focus:outline-none"
                />
              </div>
            </div>
          ) : null}

          {error ? (
            <p
              className="flex items-start gap-1.5 text-xs text-rose-400"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(147,51,234,0.45)] transition-all duration-150 hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-80"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {isFirstTimeSetup ? 'Creating account…' : 'Signing in…'}
              </>
            ) : isFirstTimeSetup ? (
              'Create Admin Account'
            ) : (
              'Login'
            )}
          </button>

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

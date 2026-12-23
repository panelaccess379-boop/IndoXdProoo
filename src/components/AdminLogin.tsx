import React, { useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Info,
  Loader2,
  Shield,
} from 'lucide-react';
import { AdminAccount } from '../types/vpn';
import { auth, googleProvider } from '../lib/firebase';
import { checkUserAdminRecord } from '../lib/firestoreSync';

interface AdminLoginProps {
  onSuccess: (admin: AdminAccount) => void;
  onBackToSite: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onSuccess,
  onBackToSite,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleLogin = async () => {
    setError('');
    setIsSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      if (!user.emailVerified) {
        await signOut(auth);
        setError('Please verify your Google email address before signing in.');
        return;
      }

      const adminAccount = await checkUserAdminRecord(
        user.uid,
        user.email,
        user.emailVerified
      );
      if (!adminAccount || !adminAccount.active) {
        await signOut(auth);
        setError('This Google account is not authorized as an administrator.');
        return;
      }

      onSuccess(adminAccount);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in was cancelled. Please try again.');
      } else if (code === 'auth/popup-blocked') {
        setError(
          'Pop-up was blocked by the browser. Allow pop-ups for this site and try again.'
        );
      } else {
        setError('Unable to sign in right now. Please try again.');
      }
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
            Sign in to manage VPN entries, codes, and payment settings across
            all devices.
          </p>
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-violet-500/20 bg-[#130d24] px-3.5 py-2.5 text-[11px] leading-relaxed text-violet-200/85">
          <Info
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400"
            aria-hidden="true"
          />
          <span>
            Authenticate with your authorized administrator Google account. All
            Redeem Codes, IP Codes, and settings sync directly with the shared
            cloud database.
          </span>
        </div>

        <div className="mt-6 space-y-4">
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

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isSubmitting}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(147,51,234,0.45)] transition-all duration-150 hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-80"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              <>
                <Shield className="h-4 w-4" aria-hidden="true" />
                Sign in with Google
              </>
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
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { AdminAccount, AdminRole } from '../types/vpn';

interface AdminIdsSectionProps {
  currentAdmin: AdminAccount;
  adminAccounts: AdminAccount[];
  onAddAdmin: (entry: Omit<AdminAccount, 'id' | 'createdAt'>) => void;
  onUpdateAdmin: (
    id: string,
    patch: Omit<AdminAccount, 'id' | 'createdAt'>
  ) => void;
  onToggleAdmin: (id: string) => void;
  onRequestDeleteAdmin: (account: AdminAccount) => void;
  onClose: () => void;
}

const ROLE_OPTIONS: AdminRole[] = ['Super Admin', 'Operator', 'Moderator'];

export const AdminIdsSection: React.FC<AdminIdsSectionProps> = ({
  currentAdmin,
  adminAccounts,
  onAddAdmin,
  onUpdateAdmin,
  onToggleAdmin,
  onRequestDeleteAdmin,
  onClose,
}) => {
  const isAuthorized = currentAdmin.role === 'Super Admin';
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adminIdCode, setAdminIdCode] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<AdminRole>('Operator');
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');

  if (!isAuthorized) {
    return (
      <div className="rounded-2xl border border-violet-500/20 bg-[#0b0816] p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-white">
          Restricted Access
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-xs text-violet-200/60">
          Only authorized Super Admin accounts can view or modify Admin IDs.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-xs font-medium text-violet-100 hover:bg-violet-500/20"
        >
          Back to Management Tabs
        </button>
      </div>
    );
  }

  const openAdd = () => {
    const nextNum = String(adminAccounts.length + 1).padStart(3, '0');
    setEditingId(null);
    setAdminIdCode(`ADM-${nextNum}`);
    setUsername('');
    setRole('Operator');
    setActive(true);
    setError('');
    setFormOpen(true);
  };

  const openEdit = (account: AdminAccount) => {
    setEditingId(account.id);
    setAdminIdCode(account.adminId);
    setUsername(account.username);
    setRole(account.role);
    setActive(account.active);
    setError('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = adminIdCode.trim().toUpperCase();
    const cleanUser = username.trim();

    if (!cleanId || !/^[A-Z0-9-]{3,16}$/.test(cleanId)) {
      setError('Admin ID must be 3–16 uppercase letters, numbers, or hyphens.');
      return;
    }
    if (!cleanUser || cleanUser.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }

    const dupId = adminAccounts.some(
      (a) => a.id !== editingId && a.adminId.toUpperCase() === cleanId
    );
    if (dupId) {
      setError('That Admin ID is already in use.');
      return;
    }

    const dupUser = adminAccounts.some(
      (a) =>
        a.id !== editingId &&
        a.username.toLowerCase() === cleanUser.toLowerCase()
    );
    if (dupUser) {
      setError('That username is already registered.');
      return;
    }

    const payload = {
      adminId: cleanId,
      username: cleanUser,
      role,
      active,
    };

    if (editingId) {
      onUpdateAdmin(editingId, payload);
    } else {
      onAddAdmin(payload);
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-500/20 bg-[#0b0816] p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-600/20 text-violet-200">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-white">
              Admin IDs Management
            </h2>
            <p className="text-xs text-violet-200/60">
              Authorized access only · Signed in as{' '}
              <span className="font-mono text-violet-200">
                {currentAdmin.adminId}
              </span>{' '}
              ({currentAdmin.role})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(124,58,237,0.35)] hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Admin
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-xl border border-violet-500/25 bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-violet-100/80 hover:border-violet-400/50 hover:text-white"
          >
            Close
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-violet-500/20 bg-[#0b0816]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left">
            <thead>
              <tr className="border-b border-violet-500/15 text-[11px] font-medium tracking-[0.03em] text-violet-200/55">
                <th className="px-5 py-3.5">Admin ID</th>
                <th className="px-5 py-3.5">Username</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Account Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-500/10 text-sm">
              {adminAccounts.map((acc) => {
                const isSelf = acc.id === currentAdmin.id;
                return (
                  <tr
                    key={acc.id}
                    className="transition-colors hover:bg-violet-500/[0.05]"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-violet-200">
                      {acc.adminId}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-white">
                      {acc.username}
                      {isSelf ? (
                        <span className="ml-2 text-[11px] font-normal text-violet-300/70">
                          (current)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-violet-100/80">
                      {acc.role}
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => onToggleAdmin(acc.id)}
                        className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${
                          acc.active
                            ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                            : 'border-violet-500/20 bg-white/[0.04] text-violet-200/55 hover:text-white'
                        }`}
                      >
                        {acc.active ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Active
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Disabled
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(acc)}
                          aria-label={`Edit ${acc.username}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/20 bg-white/[0.04] text-violet-200 transition-colors hover:border-violet-400/50 hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => onRequestDeleteAdmin(acc)}
                          aria-label={`Remove ${acc.username}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/20 bg-white/[0.04] text-violet-200 transition-colors hover:border-rose-400/45 hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Admin Modal */}
      {formOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-violet-500/30 bg-[#100a1f] p-6 shadow-2xl shadow-black/80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-violet-500/20 pb-3.5">
              <h3 className="text-base font-semibold text-white">
                {editingId ? 'Edit Admin Account' : 'Add Admin Account'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-violet-200/70 hover:bg-violet-500/15 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-violet-100/90">
                  Admin ID
                </label>
                <input
                  type="text"
                  value={adminIdCode}
                  onChange={(e) => {
                    setAdminIdCode(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="ADM-002"
                  className="min-h-[44px] w-full rounded-xl border border-violet-500/30 bg-[#080512] px-3.5 font-mono text-sm uppercase text-white focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-violet-100/90">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter username"
                  className="min-h-[44px] w-full rounded-xl border border-violet-500/30 bg-[#080512] px-3.5 text-sm text-white focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-violet-100/90">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as AdminRole)}
                  className="min-h-[44px] w-full rounded-xl border border-violet-500/30 bg-[#080512] px-3.5 text-sm text-white focus:border-violet-400 focus:outline-none"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt} className="bg-[#100a1f]">
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-violet-500/20 bg-[#080512] px-3.5 py-2.5">
                <span className="text-xs font-medium text-violet-100">
                  Account Active
                </span>
                <input
                  type="checkbox"
                  checked={active}
                  disabled={editingId === currentAdmin.id}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 accent-violet-500"
                />
              </label>

              {error ? (
                <p className="text-xs text-rose-400" role="alert">
                  {error}
                </p>
              ) : null}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[40px] rounded-xl border border-violet-500/25 bg-white/[0.04] px-4 py-2 text-xs font-medium text-violet-100 hover:bg-violet-500/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 py-2 text-xs font-semibold text-white hover:brightness-110"
                >
                  {editingId ? 'Save Changes' : 'Add Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};

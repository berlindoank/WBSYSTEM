import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type { AppUser, UserPermissions, UserRole } from '../types';
import { authFetch } from '../utils/authClient';

interface AccessLoginViewProps {
  currentUser: AppUser;
  onUserUpdated: (updated: AppUser) => void;
  onLogout: () => void;
}

const PERMISSION_LABELS: Array<{ key: keyof UserPermissions; label: string; group: string }> = [
  { key: 'canWeighGeneral', label: 'Weigh Bridge: Komoditas Umum (Sawit, CPO, Material)', group: 'Weigh Bridge' },
  { key: 'canWeighRubber', label: 'Weigh Bridge: Modul Timbang Karet & Lab KKK', group: 'Weigh Bridge' },
  { key: 'canProcessQueue', label: 'Weigh Bridge: Update Timbangan Keluar (Antrean)', group: 'Weigh Bridge' },
  { key: 'canViewReports', label: 'Menu Report: Lihat Laporan & Cetak Slip', group: 'Report & DB' },
  { key: 'canExportReports', label: 'Menu Report: Export Data CSV / Excel (.xls)', group: 'Report & DB' },
  { key: 'canEditCompletedTickets', label: 'Ubah / Koreksi Database Tiket Sudah Ditimbang', group: 'Report & DB' },
  { key: 'canAccessMaster', label: 'Menu Master: Perusahaan, Komoditas, Kontrak CPO', group: 'Administrasi' },
  { key: 'canAccessTools', label: 'Menu Tools: Pengaturan Fitur & Komoditas Aktif', group: 'Administrasi' },
];

function defaultPermissionsForRole(role: UserRole): UserPermissions {
  if (role === 'superuser') {
    return {
      canWeighGeneral: true,
      canWeighRubber: true,
      canProcessQueue: true,
      canViewReports: true,
      canExportReports: true,
      canEditCompletedTickets: true,
      canAccessMaster: true,
      canAccessTools: true,
    };
  }
  if (role === 'supervisor') {
    return {
      canWeighGeneral: true,
      canWeighRubber: true,
      canProcessQueue: true,
      canViewReports: true,
      canExportReports: true,
      canEditCompletedTickets: true,
      canAccessMaster: true,
      canAccessTools: false,
    };
  }
  return {
    canWeighGeneral: true,
    canWeighRubber: true,
    canProcessQueue: true,
    canViewReports: false,
    canExportReports: false,
    canEditCompletedTickets: false,
    canAccessMaster: false,
    canAccessTools: false,
  };
}

export const AccessLoginView: React.FC<AccessLoginViewProps> = ({
  currentUser,
  onUserUpdated,
  onLogout,
}) => {
  const isSuperUser = currentUser.role === 'superuser';

  const [users, setUsers] = useState<AppUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Create / Edit User Form (Super User)
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [formUsername, setFormUsername] = useState('');
  const [formFullName, setFormFullName] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('operator');
  const [formPassword, setFormPassword] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [formPerms, setFormPerms] = useState<UserPermissions>(defaultPermissionsForRole('operator'));
  const [savingUser, setSavingUser] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Own Password Change
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!isSuperUser) return;
    setLoadingUsers(true);
    try {
      const res = await authFetch('/api/users');
      if (res.ok) {
        const list: AppUser[] = await res.json();
        setUsers(list);
      }
    } finally {
      setLoadingUsers(false);
    }
  }, [isSuperUser]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const resetForm = () => {
    setEditingUser(null);
    setFormUsername('');
    setFormFullName('');
    setFormRole('operator');
    setFormPassword('');
    setFormActive(true);
    setFormPerms(defaultPermissionsForRole('operator'));
  };

  const handleSelectRole = (nextRole: UserRole) => {
    setFormRole(nextRole);
    setFormPerms(defaultPermissionsForRole(nextRole));
  };

  const startEditUser = (u: AppUser) => {
    setEditingUser(u);
    setFormUsername(u.username);
    setFormFullName(u.fullName);
    setFormRole(u.role);
    setFormPassword('');
    setFormActive(u.active);
    setFormPerms({ ...u.permissions });
    setFeedback(null);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!editingUser && (!formUsername.trim() || !formFullName.trim() || formPassword.length < 6)) {
      setFeedback({
        type: 'err',
        msg: 'Username ID, nama lengkap, dan password (minimal 6 karakter) wajib diisi.',
      });
      return;
    }

    if (editingUser && formPassword.length > 0 && formPassword.length < 6) {
      setFeedback({ type: 'err', msg: 'Jika ingin reset password, minimal 6 karakter.' });
      return;
    }

    setSavingUser(true);
    try {
      const endpoint = editingUser
        ? `/api/users/${encodeURIComponent(editingUser.id)}`
        : '/api/users';
      const method = editingUser ? 'PATCH' : 'POST';
      const payload: Record<string, unknown> = {
        fullName: formFullName.trim(),
        role: formRole,
        active: formActive,
        permissions: formPerms,
      };
      if (!editingUser) {
        payload.username = formUsername.trim().toLowerCase();
        payload.password = formPassword;
      } else if (formPassword.length > 0) {
        payload.password = formPassword;
      }

      const res = await authFetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Gagal menyimpan akun user.');
      }

      const saved = json as AppUser;
      if (saved.id === currentUser.id) {
        onUserUpdated(saved);
      }

      setFeedback({
        type: 'ok',
        msg: editingUser
          ? `Akun ${saved.username} (${saved.role.toUpperCase()}) berhasil diperbarui.`
          : `ID User baru "${saved.username}" (${saved.role.toUpperCase()}) berhasil dibuat.`,
      });
      resetForm();
      await loadUsers();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menyimpan user.',
      });
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleActive = async (u: AppUser) => {
    setFeedback(null);
    const res = await authFetch(`/api/users/${encodeURIComponent(u.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !u.active }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFeedback({ type: 'err', msg: json.error || 'Gagal mengubah status user.' });
      return;
    }
    await loadUsers();
  };

  const handleDeleteUser = async (id: string) => {
    setFeedback(null);
    const res = await authFetch(`/api/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFeedback({ type: 'err', msg: json.error || 'Gagal menghapus user.' });
      return;
    }
    setConfirmDeleteId(null);
    setFeedback({ type: 'ok', msg: 'Akun user berhasil dihapus dari database SQL.' });
    await loadUsers();
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newPwd.length < 6) {
      setFeedback({ type: 'err', msg: 'Password baru minimal 6 karakter.' });
      return;
    }
    setSavingPwd(true);
    try {
      const res = await authFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: curPwd, newPassword: newPwd }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Gagal mengubah password.');
      }
      setCurPwd('');
      setNewPwd('');
      setFeedback({ type: 'ok', msg: 'Password akun Anda berhasil diperbarui.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal mengubah password.',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  const roleBadge = (role: UserRole) => {
    if (role === 'superuser') {
      return 'bg-slate-900 text-emerald-400 border border-slate-700';
    }
    if (role === 'supervisor') {
      return 'bg-blue-900 text-white border border-blue-700';
    }
    return 'bg-emerald-700 text-white border border-emerald-600';
  };

  return (
    <div className="space-y-3">
      {/* Top Session & Role Banner */}
      <div className="bg-slate-900 text-white rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight">
              Master → Access Login &amp; Manajemen Hak Akses User
            </h2>
            <p className="text-xs text-slate-300">
              Login aktif: <strong className="text-emerald-400 font-mono">{currentUser.username}</strong> ({currentUser.fullName}) · Role:{' '}
              <strong className="uppercase">{currentUser.role}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="px-3.5 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Logout / Ganti Akun
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-4 py-2 text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-700 text-white'
              : 'bg-red-700 text-white'
          }`}
        >
          <span>{feedback.msg}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isSuperUser ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start">
          {/* Left: Create / Edit User & Menu Permissions (5 cols) */}
          <form
            onSubmit={handleSaveUser}
            className="xl:col-span-5 bg-white border border-slate-300 rounded-xl overflow-hidden shadow-xs"
          >
            <div className="bg-gradient-to-r from-[#081A33] to-[#0B392A] text-white px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold">
                <UserCog className="w-4 h-4 text-emerald-400" />
                <span>
                  {editingUser
                    ? `Edit User: ${editingUser.username}`
                    : 'Buat ID User Baru (Di Bawah Super User)'}
                </span>
              </div>
              {editingUser && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] bg-slate-800 hover:bg-slate-700 px-2 py-0.5 rounded cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="p-3.5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Username ID *</label>
                  <input
                    disabled={Boolean(editingUser)}
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value.toLowerCase())}
                    placeholder="cth: op_timbang1"
                    className="w-full h-8 px-2.5 font-mono bg-white disabled:bg-slate-100 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                  <input
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    placeholder="cth: Rudi Hartono"
                    className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Level / Role User *</label>
                  <select
                    value={formRole}
                    onChange={(e) => handleSelectRole(e.target.value as UserRole)}
                    className="w-full h-8 px-2 bg-white border border-slate-300 rounded-md font-semibold"
                  >
                    <option value="operator">Operator (Menu Disesuaikan)</option>
                    <option value="supervisor">Supervisor (Laporan &amp; Ubah Data)</option>
                    <option value="superuser">Super User (Akses Penuh)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {editingUser ? 'Reset Password (Opsional)' : 'Password *'}
                  </label>
                  <input
                    type="password"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder={editingUser ? 'Kosongkan jika tetap' : 'Min. 6 karakter'}
                    className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              {/* Granular Menu Permissions */}
              <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Pengaturan Akses Menu &amp; Database</span>
                  {formRole === 'operator' && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setFormPerms(defaultPermissionsForRole('operator'))}
                        className="px-2 py-0.5 text-[10px] font-semibold bg-white border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                      >
                        Timbang Saja
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFormPerms({
                            ...defaultPermissionsForRole('operator'),
                            canViewReports: true,
                            canExportReports: true,
                          })
                        }
                        className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-900 border border-emerald-300 rounded hover:bg-emerald-200 cursor-pointer"
                      >
                        + Report
                      </button>
                    </div>
                  )}
                </div>

                {formRole === 'superuser' ? (
                  <div className="text-[11px] text-emerald-800 font-medium">
                    Super User otomatis memiliki akses penuh ke semua menu, pembuatan user, laporan, dan koreksi database.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {PERMISSION_LABELS.map((item) => {
                      const lockedTrue =
                        formRole === 'supervisor' &&
                        (item.key === 'canViewReports' || item.key === 'canEditCompletedTickets');
                      const checked = lockedTrue ? true : formPerms[item.key];
                      return (
                        <label
                          key={item.key}
                          className={`flex items-center justify-between gap-2 px-2 py-1 rounded border text-[11px] cursor-pointer ${
                            checked
                              ? 'bg-white border-emerald-300 text-slate-900'
                              : 'bg-slate-100/80 border-slate-200 text-slate-500'
                          }`}
                        >
                          <span className="font-medium">{item.label}</span>
                          <input
                            type="checkbox"
                            disabled={lockedTrue}
                            checked={checked}
                            onChange={(e) =>
                              setFormPerms((prev) => ({
                                ...prev,
                                [item.key]: e.target.checked,
                              }))
                            }
                            className="w-3.5 h-3.5 accent-emerald-600 shrink-0"
                          />
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="w-3.5 h-3.5 accent-emerald-600"
                  />
                  Akun Aktif (Bisa Login)
                </label>

                <button
                  type="submit"
                  disabled={savingUser}
                  className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {editingUser ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {savingUser ? 'Menyimpan...' : editingUser ? 'Simpan Perubahan User' : 'Buat ID User'}
                </button>
              </div>
            </div>
          </form>

          {/* Right: Registered Users Table + Own Password (7 cols) */}
          <div className="xl:col-span-7 space-y-3.5">
            <div className="bg-white border border-slate-300 rounded-xl overflow-hidden shadow-xs">
              <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>Daftar ID User Terdaftar ({users.length})</span>
                </div>
                {loadingUsers && <span className="text-[11px] text-slate-300">Memuat...</span>}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 border-b border-slate-300 text-slate-800">
                    <tr>
                      <th className="text-left font-bold px-3 py-2">Username &amp; Nama</th>
                      <th className="text-left font-bold px-3 py-2">Role</th>
                      <th className="text-left font-bold px-3 py-2">Hak Akses Menu</th>
                      <th className="text-center font-bold px-3 py-2">Status</th>
                      <th className="text-right font-bold px-3 py-2">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {users.map((u) => {
                      const activePermLabels =
                        u.role === 'superuser'
                          ? ['Semua Menu & Pengaturan']
                          : PERMISSION_LABELS.filter((p) => u.permissions[p.key]).map((p) =>
                              p.label.split(':')[1]?.trim() || p.label
                            );
                      return (
                        <tr key={u.id} className="hover:bg-emerald-50/40">
                          <td className="px-3 py-2">
                            <div className="font-mono font-bold text-slate-900">
                              {u.username}{' '}
                              {u.id === currentUser.id && (
                                <span className="text-[10px] font-sans font-bold text-emerald-700">
                                  (Aktif)
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-600">{u.fullName}</div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${roleBadge(u.role)}`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-[11px] text-slate-700 max-w-[260px]">
                            {activePermLabels.length > 0 ? activePermLabels.join(', ') : 'Tidak ada akses'}
                          </td>
                          <td className="px-3 py-2 text-center whitespace-nowrap">
                            <button
                              type="button"
                              disabled={u.id === currentUser.id}
                              onClick={() => void handleToggleActive(u)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer disabled:opacity-60 ${
                                u.active
                                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {u.active ? 'Aktif' : 'Nonaktif'}
                            </button>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap space-x-1">
                            <button
                              type="button"
                              onClick={() => startEditUser(u)}
                              className="px-2 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            {u.id !== currentUser.id &&
                              (confirmDeleteId === u.id ? (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteUser(u.id)}
                                  className="px-2 py-1 text-[11px] font-bold bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer"
                                >
                                  Yakin Hapus
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(u.id)}
                                  className="px-2 py-1 text-[11px] font-semibold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              ))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Own Password Change Card */}
            <form
              onSubmit={handleChangeOwnPassword}
              className="bg-white border border-slate-300 rounded-xl p-3.5 flex flex-wrap items-end gap-3 text-xs"
            >
              <div className="flex items-center gap-2 font-bold text-slate-800 w-full sm:w-auto">
                <KeyRound className="w-4 h-4 text-emerald-700" />
                <span>Ganti Password Saya:</span>
              </div>
              <input
                type="password"
                value={curPwd}
                onChange={(e) => setCurPwd(e.target.value)}
                placeholder="Password lama"
                className="h-8 px-2.5 border border-slate-300 rounded-md flex-1 min-w-[140px]"
              />
              <input
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="Password baru (min 6)"
                className="h-8 px-2.5 border border-slate-300 rounded-md flex-1 min-w-[150px]"
              />
              <button
                type="submit"
                disabled={savingPwd}
                className="h-8 px-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-md cursor-pointer"
              >
                {savingPwd ? 'Menyimpan...' : 'Ubah Password'}
              </button>
            </form>
          </div>
        </div>
      ) : (
        /* Non-SuperUser View: Inspect Active Permissions + Change Own Password */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <Shield className="w-4 h-4 text-emerald-700" />
              <span>Hak Akses Menu Akun Anda</span>
            </div>
            <p className="text-slate-600">
              Pembuatan ID user baru &amp; pengaturan hak akses menu hanya dapat dilakukan oleh{' '}
              <strong>Super User</strong>. Berikut izin aktif untuk akun Anda:
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {PERMISSION_LABELS.map((p) => {
                const ok = currentUser.permissions[p.key];
                return (
                  <div
                    key={p.key}
                    className={`px-2.5 py-1.5 rounded border flex items-center justify-between ${
                      ok ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    <span>{p.label}</span>
                    <span className="font-bold">{ok ? 'DIIZINKAN' : 'TERKUNCI'}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleChangeOwnPassword}
            className="bg-white border border-slate-300 rounded-xl p-4 space-y-3 text-xs h-fit"
          >
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <KeyRound className="w-4 h-4 text-emerald-700" />
              <span>Ubah Password Akun</span>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Password Lama</label>
              <input
                type="password"
                value={curPwd}
                onChange={(e) => setCurPwd(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Password Baru (min. 6 karakter)</label>
              <input
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              disabled={savingPwd}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-md cursor-pointer"
            >
              {savingPwd ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

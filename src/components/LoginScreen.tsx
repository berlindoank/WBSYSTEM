import React, { useState } from 'react';
import { KeyRound, Lock, Scale, ShieldCheck, UserCheck } from 'lucide-react';
import type { AppUser, AuthStatus } from '../types';
import { setAuthToken } from '../utils/authClient';

interface LoginScreenProps {
  authStatus: AuthStatus;
  onAuthenticated: (user: AppUser) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ authStatus, onAuthenticated }) => {
  const isFirstRunSetup = !authStatus.hasSuperUser;

  const [username, setUsername] = useState(isFirstRunSetup ? 'superuser' : '');
  const [fullName, setFullName] = useState(isFirstRunSetup ? 'Administrator Utama' : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [envPasscode, setEnvPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isFirstRunSetup) {
      if (!username.trim() || !fullName.trim() || !password) {
        setErrorMsg('Username ID, nama lengkap, dan password wajib diisi.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password Super User minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi password tidak cocok.');
        return;
      }
    } else if (!username.trim() || !password) {
      setErrorMsg('Masukkan Username ID dan password Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isFirstRunSetup ? '/api/auth/setup-superuser' : '/api/auth/login';
      const payload = isFirstRunSetup
        ? {
            username: username.trim().toLowerCase(),
            fullName: fullName.trim(),
            password,
            envPasscode: envPasscode.trim(),
          }
        : {
            username: username.trim().toLowerCase(),
            password,
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Gagal melakukan autentikasi.');
      }

      setAuthToken(json.token);
      onAuthenticated(json.user as AppUser);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat login.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#DFE3E8] flex flex-col">
      {/* Top Blackish-Blue Desktop Header */}
      <header className="bg-gradient-to-r from-[#050F1E] via-[#091A34] to-[#07152B] text-white border-b border-[#162C4D] px-6 h-12 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display font-extrabold tracking-tight text-base">
          <span className="w-7 h-7 rounded-md bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center text-slate-950">
            <Scale className="w-4 h-4" />
          </span>
          <span>
            Weighbridge System · <span className="text-emerald-400">TimbangNusa</span>
          </span>
        </div>
        <span className="text-xs text-slate-300 font-medium">
          Access Login &amp; Kontrol Hak Akses SQL
        </span>
      </header>

      {/* Centered Desktop MDI Login Window */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-400 rounded-lg shadow-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-[#0A1F3C] via-[#0E2B52] to-[#063A29] text-white px-4 py-2.5 flex items-center justify-between border-b border-slate-700">
            <div className="flex items-center gap-2 text-xs font-bold">
              {isFirstRunSetup ? (
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              ) : (
                <Lock className="w-4 h-4 text-emerald-400" />
              )}
              <span>
                {isFirstRunSetup
                  ? 'Aktivasi Akun Super User Pertama'
                  : 'Access Login — Sistem Jembatan Timbang'}
              </span>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold">
              {isFirstRunSetup ? 'SETUP AWAL' : 'SQL AUTH'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
            {isFirstRunSetup ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3 text-emerald-950 leading-relaxed">
                <strong>Belum ada Super User terdaftar.</strong> Buat akun{' '}
                <strong>Super User</strong> utama untuk mengakses semua modul serta membuat ID
                <strong> Supervisor</strong> dan <strong>Operator</strong> di bawahnya.
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-md p-2.5 text-slate-700 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Masuk menggunakan ID <strong>Super User</strong>, <strong>Supervisor</strong>, atau{' '}
                  <strong>Operator</strong> yang telah dibuat di menu Master.
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="bg-red-50 border border-red-300 text-red-900 rounded-md px-3 py-2 font-medium">
                {errorMsg}
              </div>
            )}

            <div>
              <label htmlFor="login-username" className="block font-semibold text-slate-700 mb-1">
                Username / ID User *
              </label>
              <input
                id="login-username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={isFirstRunSetup ? 'contoh: superuser' : 'Masukkan Username ID'}
                className="w-full h-9 px-3 font-mono text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
              />
            </div>

            {isFirstRunSetup && (
              <div>
                <label htmlFor="login-fullname" className="block font-semibold text-slate-700 mb-1">
                  Nama Lengkap Penanggung Jawab *
                </label>
                <input
                  id="login-fullname"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Kepala Pabrik / Admin Utama"
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
                />
              </div>
            )}

            <div>
              <label htmlFor="login-password" className="block font-semibold text-slate-700 mb-1">
                Password *
              </label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
              />
            </div>

            {isFirstRunSetup && (
              <div>
                <label htmlFor="login-confirm" className="block font-semibold text-slate-700 mb-1">
                  Ulangi Password *
                </label>
                <input
                  id="login-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang password"
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
                />
              </div>
            )}

            {isFirstRunSetup && authStatus.envPasscodeConfigured && (
              <div>
                <label htmlFor="login-passcode" className="block font-semibold text-slate-700 mb-1">
                  Passcode Aktivasi Server *
                </label>
                <input
                  id="login-passcode"
                  type="password"
                  value={envPasscode}
                  onChange={(e) => setEnvPasscode(e.target.value)}
                  placeholder="Masukkan SUPERUSER_PASSCODE"
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-emerald-700"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 disabled:opacity-50 text-white font-bold text-sm rounded-md shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {submitting
                ? 'Memproses...'
                : isFirstRunSetup
                  ? 'Aktifkan Super User & Masuk'
                  : 'Login ke Sistem Timbangan'}
            </button>

            <div className="pt-2 border-t border-slate-200 space-y-2">
              <div className="bg-slate-900 text-slate-100 rounded px-2.5 py-1.5 flex items-center justify-between text-[11px]">
                <span>Mode Operasional Aktif:</span>
                <strong className="font-mono text-emerald-300">
                  {authStatus.scaleMode === 'simulation'
                    ? 'Simulasi (Uji Coba)'
                    : authStatus.scaleMode === 'numeric'
                      ? 'Numeric (Manual)'
                      : 'Default (RS-232 Indikator)'}
                </strong>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px] text-center">
                <div className="bg-slate-100 rounded p-1.5">
                  <div className="font-bold text-slate-900">Super User</div>
                  <div className="text-slate-600">Atur RS-232 &amp; ID</div>
                </div>
                <div className="bg-blue-50 rounded p-1.5">
                  <div className="font-bold text-blue-950">Supervisor</div>
                  <div className="text-blue-800">Laporan &amp; Ubah Data</div>
                </div>
                <div className="bg-emerald-50 rounded p-1.5">
                  <div className="font-bold text-emerald-950">Operator</div>
                  <div className="text-emerald-800">Menu Sesuai Setting</div>
                </div>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};

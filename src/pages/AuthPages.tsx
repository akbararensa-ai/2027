import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  enterDemoAccount,
  getAccountByUsername,
  getAccountWallpaperPreview,
  hasLegacyUnscopedData,
  loadRegistry,
  loginAccount,
  registerAccount,
  resetAccountPassword,
  verifyRecoveryMethod,
} from '../auth/store';
import { RECOVERY_QUESTIONS, type AccountRecord, type SessionRecord } from '../auth/types';
import { Button, Field, Input, Select } from '../components/UI';
import { WALLPAPER_PRESETS } from '../data/defaults';
import { compressImageFile } from '../utils/idb';

interface AuthScreenProps {
  lockedAccount?: AccountRecord | null;
  onAuthenticated: (account: AccountRecord, session: SessionRecord) => void;
  onToast: (msg: string) => void;
}

type AuthView = 'login' | 'register' | 'recovery-code' | 'forgot';

export function AuthScreen({ lockedAccount, onAuthenticated, onToast }: AuthScreenProps) {
  const reg = loadRegistry();
  const [view, setView] = useState<AuthView>('login');
  const [wallUrl, setWallUrl] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<string>(lockedAccount?.wallpaperPreset || 'alpine-fjord');

  // Login form
  const [loginUser, setLoginUser] = useState(lockedAccount?.username || reg.lastUsername || '');
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [busy, setBusy] = useState(false);

  // Register form
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [regUser, setRegUser] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [birthDate, setBirthDate] = useState('');
  const [recQuestion, setRecQuestion] = useState(RECOVERY_QUESTIONS[0]);
  const [recAnswer, setRecAnswer] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [migrateLegacy, setMigrateLegacy] = useState(hasLegacyUnscopedData());
  const [regError, setRegError] = useState('');
  const [newRecoveryCode, setNewRecoveryCode] = useState('');
  const [pendingRegisteredAcc, setPendingRegisteredAcc] = useState<AccountRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Forgot password flow
  const [fpStep, setFpStep] = useState<'lookup' | 'verify' | 'reset'>('lookup');
  const [fpUsername, setFpUsername] = useState('');
  const [fpAccount, setFpAccount] = useState<AccountRecord | null>(null);
  const [fpMethod, setFpMethod] = useState<'question' | 'code'>('question');
  const [fpSecret, setFpSecret] = useState('');
  const [fpNewPass, setFpNewPass] = useState('');
  const [fpConfirmPass, setFpConfirmPass] = useState('');
  const [fpError, setFpError] = useState('');

  const legacyFound = hasLegacyUnscopedData();
  const showDemoButton = !reg.demoDismissed && !lockedAccount;

  // Dynamically load saved wallpaper preview of the typed/locked username
  useEffect(() => {
    let active = true;
    const acc = lockedAccount || (loginUser.trim() ? getAccountByUsername(loginUser) : null);
    if (acc) {
      setPresetId(acc.wallpaperPreset || 'alpine-fjord');
      getAccountWallpaperPreview(acc).then((url) => {
        if (active) setWallUrl(url);
      });
    } else {
      setWallUrl(null);
      setPresetId('alpine-fjord');
    }
    return () => {
      active = false;
    };
  }, [loginUser, lockedAccount]);

  const preset = WALLPAPER_PRESETS.find((p) => p.id === presetId) || WALLPAPER_PRESETS[0];
  const bgStyle: React.CSSProperties = wallUrl
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(10,18,24,0.48) 0%, rgba(10,18,24,0.82) 100%), url("${wallUrl}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : {
        backgroundImage: `linear-gradient(180deg, rgba(10,18,24,0.28) 0%, rgba(10,18,24,0.68) 100%), ${preset.background}`,
      };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!loginUser.trim() || !loginPass) {
      setLoginError('Masukkan username dan password.');
      return;
    }
    setBusy(true);
    try {
      const res = await loginAccount(loginUser, loginPass, rememberMe);
      if (!res.ok) {
        setLoginError(res.error);
        return;
      }
      setLoginPass('');
      onAuthenticated(res.account, res.session);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setBusy(true);
    try {
      const res = await registerAccount({
        fullName,
        nickname,
        username: regUser,
        password: regPass,
        confirmPassword: regConfirm,
        birthDate,
        recoveryQuestion: recQuestion,
        recoveryAnswer: recAnswer,
        avatarDataUrl,
        migrateLegacy: legacyFound && migrateLegacy,
      });
      if (!res.ok) {
        setRegError(res.error);
        return;
      }
      setNewRecoveryCode(res.recoveryCode);
      setPendingRegisteredAcc(res.account);
      setView('recovery-code');
      onToast('Akun berhasil dibuat. Simpan kode pemulihanmu.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoEnter = async () => {
    setBusy(true);
    try {
      const { account, session } = await enterDemoAccount();
      onAuthenticated(account, session);
    } finally {
      setBusy(false);
    }
  };

  const handleFpLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setFpError('');
    const acc = getAccountByUsername(fpUsername);
    if (!acc || acc.isDemo) {
      setFpError('Akun pribadi dengan username tersebut tidak ditemukan.');
      return;
    }
    setFpAccount(acc);
    setFpStep('verify');
  };

  const handleFpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError('');
    if (!fpAccount) return;
    setBusy(true);
    try {
      const res = await verifyRecoveryMethod(fpAccount.username, fpMethod, fpSecret);
      if (!res.ok) {
        setFpError(res.error);
        return;
      }
      setFpStep('reset');
    } finally {
      setBusy(false);
    }
  };

  const handleFpReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFpError('');
    if (!fpAccount) return;
    setBusy(true);
    try {
      const res = await resetAccountPassword(fpAccount.id, fpNewPass, fpConfirmPass);
      if (!res.ok) {
        setFpError(res.error);
        return;
      }
      onToast('Password berhasil diperbarui. Seluruh datamu tetap aman.');
      setLoginUser(fpAccount.username);
      setFpStep('lookup');
      setFpSecret('');
      setFpNewPass('');
      setFpConfirmPass('');
      setView('login');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={bgStyle} className="min-h-screen w-full flex flex-col justify-between p-4 sm:p-6">
      {/* Top minimal brand row */}
      <div className="flex items-center justify-between max-w-5xl w-full mx-auto pt-2 text-white">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <circle cx="16" cy="16" r="10" strokeOpacity="0.35" />
              <path d="M16 6 A10 10 0 1 1 7.5 21" />
              <line x1="16" y1="16" x2="16" y2="10.5" />
              <line x1="16" y1="16" x2="20" y2="18.2" stroke="#9eeae6" />
            </svg>
          </div>
          <span className="font-display text-lg font-bold tracking-tight">myLiFEOS</span>
        </div>
        <span className="text-xs text-white/75">Personal Life Operating System</span>
      </div>

      {/* Centered Card */}
      <div className="w-full max-w-md mx-auto my-6">
        <div className="bg-white/95 dark:bg-[#142029]/95 backdrop-blur-md rounded-3xl p-6 sm:p-7 shadow-2xl border border-white/20 dark:border-white/10 text-[#14232c] dark:text-[#e8eef2]">
          {/* LOGIN VIEW */}
          {view === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="mb-2">
                <h1 className="font-display text-2xl font-bold tracking-tight">
                  {lockedAccount ? `Buka Kunci · ${lockedAccount.nickname}` : 'Masuk ke myLiFEOS'}
                </h1>
                <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-1">
                  {lockedAccount
                    ? 'Sesi terkunci otomatis untuk menjaga privasi. Timer aktif tetap berjalan.'
                    : 'Track your time. Build your skills. Capture your memories.'}
                </p>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-[#fae8e8] dark:bg-[#3a1f22] text-[#9b2c2c] dark:text-[#fca5a5] text-xs font-medium">
                  {loginError}
                </div>
              )}

              <Field label="Username">
                <Input
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="Masukkan username"
                  autoComplete="username"
                  required
                />
              </Field>

              <Field label="Password">
                <div className="relative">
                  <Input
                    type={showLoginPass ? 'text' : 'password'}
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Masukkan password"
                    autoComplete="current-password"
                    className="pr-11"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass((v) => !v)}
                    aria-label={showLoginPass ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#6c808c] hover:text-[#14232c] dark:hover:text-white"
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </Field>

              <div className="flex items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer text-[#3c505c] dark:text-[#b2c4cf]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent)] rounded"
                  />
                  Ingat saya
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setFpUsername(loginUser);
                    setFpStep('lookup');
                    setFpError('');
                    setView('forgot');
                  }}
                  className="font-medium text-[var(--accent)] hover:underline"
                >
                  Lupa password?
                </button>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                <Lock className="w-4 h-4" />
                {busy ? 'Memeriksa...' : 'Masuk'}
              </Button>

              <div className="pt-3 border-t border-[#14232c]/[0.08] dark:border-white/[0.08] flex flex-col gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setRegError('');
                    setView('register');
                  }}
                >
                  <UserPlus className="w-4 h-4" />
                  Buat Akun Baru
                </Button>
                {showDemoButton && (
                  <button
                    type="button"
                    onClick={handleDemoEnter}
                    disabled={busy}
                    className="text-xs font-medium text-[#526673] dark:text-[#9fb2be] hover:text-[var(--accent)] py-2 transition-colors"
                  >
                    Coba Akun Demo (data terpisah & bisa dihapus)
                  </button>
                )}
              </div>
            </form>
          )}

          {/* REGISTER VIEW */}
          {view === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5 max-h-[76vh] overflow-y-auto pr-1">
              <div className="flex items-center gap-2.5 mb-1">
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="p-2 -ml-2 rounded-xl text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                  aria-label="Kembali ke login"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <h1 className="font-display text-xl font-bold">Buat Akun Pribadi</h1>
                  <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                    Setiap akun memiliki ruang data & wallpaper terpisah
                  </p>
                </div>
              </div>

              {regError && (
                <div className="p-3 rounded-xl bg-[#fae8e8] dark:bg-[#3a1f22] text-[#9b2c2c] dark:text-[#fca5a5] text-xs font-medium">
                  {regError}
                </div>
              )}

              <div className="flex items-center gap-3">
                {avatarDataUrl ? (
                  <img src={avatarDataUrl} alt="Avatar" className="w-12 h-12 rounded-full object-cover shrink-0" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#e9eff2] dark:bg-[#1b2a35] flex items-center justify-center text-[#6c808c] shrink-0">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                )}
                <label className="text-xs font-medium text-[var(--accent)] cursor-pointer hover:underline">
                  {avatarDataUrl ? 'Ganti foto profil (opsional)' : 'Tambah foto profil (opsional)'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        setAvatarDataUrl(await compressImageFile(f, 512, 0.8));
                      } catch {
                        onToast('Foto gagal dibaca.');
                      }
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Nama lengkap">
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </Field>
                <Field label="Nama panggilan">
                  <Input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="Opsional" />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Username (unik)">
                  <Input value={regUser} onChange={(e) => setRegUser(e.target.value)} placeholder="min. 3 karakter" required />
                </Field>
                <Field label="Tanggal lahir (opsional)">
                  <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Password (min. 8)">
                  <div className="relative">
                    <Input
                      type={showRegPass ? 'text' : 'password'}
                      value={regPass}
                      onChange={(e) => setRegPass(e.target.value)}
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass((v) => !v)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-[#6c808c]"
                    >
                      {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </Field>
                <Field label="Konfirmasi password">
                  <Input
                    type={showRegPass ? 'text' : 'password'}
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    required
                  />
                </Field>
              </div>

              <Field label="Pertanyaan pemulihan akun">
                <Select value={recQuestion} onChange={(e) => setRecQuestion(e.target.value)}>
                  {RECOVERY_QUESTIONS.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Jawaban pemulihan">
                <Input
                  value={recAnswer}
                  onChange={(e) => setRecAnswer(e.target.value)}
                  placeholder="Akan di-hash aman untuk reset password"
                  required
                />
              </Field>

              {legacyFound && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--accent-soft)] text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={migrateLegacy}
                    onChange={(e) => setMigrateLegacy(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[var(--accent)]"
                  />
                  <span className="text-[#14232c] dark:text-[#e8eef2]">
                    <strong>Migrasikan data lama</strong> yang sudah ada di perangkat ini ke akun baru (tanpa menghapus data lama).
                  </span>
                </label>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? 'Membuat akun...' : 'Daftar & Buat Kode Pemulihan'}
              </Button>
            </form>
          )}

          {/* RECOVERY CODE DISPLAY */}
          {view === 'recovery-code' && pendingRegisteredAcc && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[var(--accent)]">
                <ShieldCheck className="w-6 h-6" />
                <h1 className="font-display text-xl font-bold text-[#14232c] dark:text-[#e8eef2]">
                  Simpan Kode Pemulihan
                </h1>
              </div>
              <p className="text-xs text-[#526673] dark:text-[#9fb2be] leading-relaxed">
                Kode ini hanya ditampilkan <strong>satu kali</strong> karena disimpan dalam bentuk hash aman. Catat atau salin sebagai cadangan jika lupa password.
              </p>
              <div className="p-4 rounded-2xl bg-[#f4f7f9] dark:bg-[#0f1920] flex items-center justify-between gap-3">
                <code className="font-mono text-lg font-bold tracking-wider text-[#14232c] dark:text-[#e8eef2]">
                  {newRecoveryCode}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(newRecoveryCode).catch(() => {});
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="p-2 rounded-xl bg-white dark:bg-[#142029] text-[var(--accent)]"
                  aria-label="Salin kode"
                >
                  {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  setLoginUser(pendingRegisteredAcc.username);
                  setNewRecoveryCode('');
                  setView('login');
                }}
              >
                Saya Sudah Menyimpannya — Lanjut Login
              </Button>
            </div>
          )}

          {/* FORGOT / RESET PASSWORD */}
          {view === 'forgot' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="p-2 -ml-2 rounded-xl text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                  aria-label="Kembali"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <h1 className="font-display text-xl font-bold">Pulihkan Akun</h1>
                  <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                    Reset password tidak menghapus data kehidupanmu
                  </p>
                </div>
              </div>

              {fpError && (
                <div className="p-3 rounded-xl bg-[#fae8e8] dark:bg-[#3a1f22] text-[#9b2c2c] dark:text-[#fca5a5] text-xs font-medium">
                  {fpError}
                </div>
              )}

              {fpStep === 'lookup' && (
                <form onSubmit={handleFpLookup} className="space-y-4">
                  <Field label="Username akun">
                    <Input
                      value={fpUsername}
                      onChange={(e) => setFpUsername(e.target.value)}
                      placeholder="Masukkan username"
                      required
                    />
                  </Field>
                  <Button type="submit" size="lg" className="w-full">
                    Lanjutkan
                  </Button>
                </form>
              )}

              {fpStep === 'verify' && fpAccount && (
                <form onSubmit={handleFpVerify} className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'question', label: 'Pertanyaan Keamanan' },
                        { id: 'code', label: 'Kode Pemulihan' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setFpMethod(m.id);
                          setFpSecret('');
                          setFpError('');
                        }}
                        className={`py-2.5 min-h-[42px] rounded-xl text-xs font-medium ${
                          fpMethod === m.id
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-[#f4f7f9] dark:bg-[#0f1920] text-[#526673] dark:text-[#9fb2be]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {fpMethod === 'question' ? (
                    <Field label={fpAccount.recoveryQuestion}>
                      <Input
                        value={fpSecret}
                        onChange={(e) => setFpSecret(e.target.value)}
                        placeholder="Masukkan jawaban pemulihan"
                        required
                      />
                    </Field>
                  ) : (
                    <Field label="Kode pemulihan (XXXX-XXXX-XXXX)">
                      <Input
                        value={fpSecret}
                        onChange={(e) => setFpSecret(e.target.value)}
                        placeholder="ABCD-EFGH-JKLM"
                        required
                      />
                    </Field>
                  )}
                  <Button type="submit" size="lg" className="w-full" disabled={busy}>
                    <KeyRound className="w-4 h-4" />
                    Verifikasi Kepemilikan
                  </Button>
                </form>
              )}

              {fpStep === 'reset' && (
                <form onSubmit={handleFpReset} className="space-y-4">
                  <Field label="Password baru (min. 8 karakter)">
                    <Input
                      type="password"
                      value={fpNewPass}
                      onChange={(e) => setFpNewPass(e.target.value)}
                      required
                    />
                  </Field>
                  <Field label="Konfirmasi password baru">
                    <Input
                      type="password"
                      value={fpConfirmPass}
                      onChange={(e) => setFpConfirmPass(e.target.value)}
                      required
                    />
                  </Field>
                  <Button type="submit" size="lg" className="w-full" disabled={busy}>
                    Simpan Password Baru
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Honest Offline Security Note */}
      <p className="text-center text-[11px] text-white/75 max-w-md mx-auto pb-2 leading-relaxed">
        Offline-first · Password & jawaban pemulihan di-hash dengan Web Crypto PBKDF2 + salt unik. Data catatan lokal di browser/WebView tidak terenkripsi di level perangkat—lakukan backup berkala.
      </p>
    </div>
  );
}

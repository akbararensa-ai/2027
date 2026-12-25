import { useState } from 'react';
import { Check, Copy, KeyRound, LogOut, Shield, Trash2 } from 'lucide-react';
import {
  changeAccountPassword,
  changeAccountUsername,
  updateAccountMeta,
  updateAccountRecovery,
} from '../auth/store';
import { RECOVERY_QUESTIONS, type AccountRecord } from '../auth/types';
import { BackHeader, Button, Card, Field, Input, Modal, Select } from '../components/UI';

interface AccountSettingsPageProps {
  account: AccountRecord;
  onBack: () => void;
  onAccountUpdated: (updated: AccountRecord) => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
  onOpenProfile: () => void;
  onOpenWallpaper: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
}

export function AccountSettingsPage({
  account,
  onBack,
  onAccountUpdated,
  onLogout,
  onDeleteAccount,
  onOpenProfile,
  onOpenWallpaper,
  onOpenSettings,
  onToast,
}: AccountSettingsPageProps) {
  const [newUsername, setNewUsername] = useState(account.username);
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [recQuestion, setRecQuestion] = useState(account.recoveryQuestion || RECOVERY_QUESTIONS[0]);
  const [recAnswer, setRecAnswer] = useState('');
  const [regenCode, setRegenCode] = useState(false);
  const [freshCode, setFreshCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const handleUsername = (e: React.FormEvent) => {
    e.preventDefault();
    const res = changeAccountUsername(account.id, newUsername);
    if (!res.ok) {
      onToast(res.error);
      return;
    }
    onAccountUpdated(res.account);
    onToast('Username berhasil diperbarui.');
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await changeAccountPassword(account.id, oldPass, newPass, confirmPass);
    if (!res.ok) {
      onToast(res.error);
      return;
    }
    setOldPass('');
    setNewPass('');
    setConfirmPass('');
    onToast('Password berhasil diganti.');
  };

  const handleRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateAccountRecovery(account.id, recQuestion, recAnswer, regenCode);
    if (!res.ok) {
      onToast(res.error);
      return;
    }
    setRecAnswer('');
    setRegenCode(false);
    if (res.newRecoveryCode) {
      setFreshCode(res.newRecoveryCode);
    }
    onAccountUpdated({ ...account, recoveryQuestion: recQuestion });
    onToast('Metode pemulihan diperbarui.');
  };

  return (
    <div className="space-y-5">
      <BackHeader
        title="Account Settings"
        subtitle={`@${account.username}${account.isDemo ? ' · Akun Demo' : ' · Akun Pribadi'}`}
        onBack={onBack}
      />

      {/* Quick Links */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Button variant="secondary" onClick={onOpenProfile}>Edit Biodata & Foto</Button>
        <Button variant="secondary" onClick={onOpenWallpaper}>Wallpaper & Tema</Button>
        <Button variant="secondary" onClick={onOpenSettings}>Backup & Restore Akun</Button>
      </div>

      {/* Auto-Lock */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[var(--accent)]" />
          <h3 className="font-display font-bold">Kunci Otomatis & Sesi</h3>
        </div>
        <Field label="Kunci otomatis saat tidak aktif">
          <Select
            value={account.autoLockMinutes}
            onChange={(e) => {
              const mins = Number(e.target.value);
              const updated = updateAccountMeta(account.id, { autoLockMinutes: mins });
              if (updated) onAccountUpdated(updated);
              onToast(mins === 0 ? 'Auto-lock dinonaktifkan.' : `Auto-lock diatur ${mins} menit.`);
            }}
          >
            <option value={0}>Nonaktif</option>
            <option value={5}>5 menit</option>
            <option value={15}>15 menit</option>
            <option value={30}>30 menit</option>
            <option value={60}>60 menit</option>
          </Select>
        </Field>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onLogout}>
            <LogOut className="w-4 h-4" />
            Logout / Ganti Akun
          </Button>
        </div>
      </Card>

      {!account.isDemo && (
        <>
          <Card className="space-y-3">
            <h3 className="font-display font-bold">Ganti Username</h3>
            <form onSubmit={handleUsername} className="flex flex-col sm:flex-row gap-2.5">
              <Input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required />
              <Button type="submit">Simpan Username</Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <h3 className="font-display font-bold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[var(--accent)]" />
              Ganti Password
            </h3>
            <form onSubmit={handlePassword} className="space-y-3">
              <Field label="Password lama">
                <Input type="password" value={oldPass} onChange={(e) => setOldPass(e.target.value)} required />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Password baru (min. 8)">
                  <Input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} required />
                </Field>
                <Field label="Konfirmasi password baru">
                  <Input type="password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} required />
                </Field>
              </div>
              <Button type="submit">Perbarui Password</Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <h3 className="font-display font-bold">Perbarui Metode Pemulihan</h3>
            <form onSubmit={handleRecovery} className="space-y-3">
              <Field label="Pertanyaan keamanan">
                <Select value={recQuestion} onChange={(e) => setRecQuestion(e.target.value)}>
                  {RECOVERY_QUESTIONS.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Jawaban baru">
                <Input
                  value={recAnswer}
                  onChange={(e) => setRecAnswer(e.target.value)}
                  placeholder="Masukkan jawaban baru"
                  required
                />
              </Field>
              <label className="inline-flex items-center gap-2 text-xs text-[#3c505c] dark:text-[#b2c4cf] cursor-pointer">
                <input
                  type="checkbox"
                  checked={regenCode}
                  onChange={(e) => setRegenCode(e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
                Buat ulang kode pemulihan (kode lama tidak berlaku lagi)
              </label>
              <div>
                <Button type="submit" variant="secondary">Simpan Pemulihan</Button>
              </div>
            </form>

            {freshCode && (
              <div className="p-3.5 rounded-xl bg-[var(--accent-soft)] flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-[var(--accent-text)]">Kode pemulihan baru (simpan sekarang)</p>
                  <code className="font-mono text-base font-bold">{freshCode}</code>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(freshCode).catch(() => {});
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="p-2 rounded-lg bg-white dark:bg-[#142029]"
                >
                  {copied ? <Check className="w-4 h-4 text-[var(--accent)]" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Honest security note */}
      <Card className="text-xs text-[#526673] dark:text-[#9fb2be] space-y-1.5">
        <p className="font-semibold text-[#14232c] dark:text-[#e8eef2]">Batasan Keamanan Penyimpanan Lokal</p>
        <p>
          Password, jawaban pemulihan, dan kode pemulihan disimpan menggunakan hash Web Crypto API (PBKDF2-SHA256 dengan salt unik). Namun karena berjalan 100% offline di browser atau WebView HP, isi catatan/jurnal di LocalStorage dan IndexedDB tidak terenkripsi di level perangkat. Hindari menyimpan rahasia sangat sensitif dan selalu buat Backup JSON.
        </p>
      </Card>

      {/* Danger Zone */}
      <Card className="space-y-3 border-[#9b2c2c]/25">
        <h3 className="font-display font-bold text-[#9b2c2c] dark:text-[#fca5a5]">
          {account.isDemo ? 'Hapus Akun Demo' : 'Hapus Akun Permanen'}
        </h3>
        <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
          {account.isDemo
            ? 'Menghapus akun demo tidak memengaruhi akun pribadi dan akun demo tidak akan dibuat ulang otomatis.'
            : 'Seluruh data, foto, wallpaper, dan riwayat khusus akun ini akan dihapus permanen.'}
        </p>
        <Button variant="danger" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="w-4 h-4" />
          {account.isDemo ? 'Hapus Akun Demo' : 'Hapus Akun Ini'}
        </Button>
      </Card>

      <Modal
        open={confirmDelete}
        title={account.isDemo ? 'Hapus akun demo?' : `Hapus akun @${account.username}?`}
        onClose={() => {
          setConfirmDelete(false);
          setConfirmText('');
        }}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#3c505c] dark:text-[#b2c4cf] leading-relaxed">
            {account.isDemo
              ? 'Akun demo beserta seluruh data contohnya akan dihapus permanen.'
              : `Ketik "${account.username}" di bawah ini untuk mengonfirmasi penghapusan seluruh data, foto, dan wallpaper akun ini.`}
          </p>
          {!account.isDemo && (
            <Field label={`Konfirmasi username: ${account.username}`}>
              <Input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={account.username}
              />
            </Field>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmDelete(false);
                setConfirmText('');
              }}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!account.isDemo && confirmText.trim() !== account.username) {
                  onToast(`Ketik "${account.username}" dengan tepat untuk mengonfirmasi.`);
                  return;
                }
                setConfirmDelete(false);
                onDeleteAccount();
              }}
            >
              Hapus Permanen
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

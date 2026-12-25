import { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  Download,
  FileDown,
  FolderKanban,
  HardDrive,
  History,
  Image,
  Moon,
  Palette,
  Repeat,
  RotateCcw,
  Settings,
  ShieldCheck,
  Smile,
  Sparkles,
  Sun,
  Target,
  Trash2,
  Upload,
  User,
  Wallet,
} from 'lucide-react';
import { BackHeader, Button, Card, ConfirmDialog, Field, Input, Select, Textarea } from '../components/UI';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ACCENT_OPTIONS, WALLPAPER_PRESETS } from '../data/defaults';
import type { AccentColor, AppSettings, AppState, RoutePage, UserProfile } from '../types';
import { compressImageFile, deleteMedia, estimateMediaUsageKB, getAllMediaEntries, saveMedia } from '../utils/idb';
import { countDemoItems, detectLegacyV1, validateBackupPayload } from '../utils/storage';
import { downloadTextFile, escapeCSV, todayISO } from '../utils/time';

/* ==================== MORE MENU ==================== */
export function MorePage({
  state,
  onNavigate,
}: {
  state: AppState;
  onNavigate: (page: RoutePage) => void;
}) {
  const groups: {
    title: string;
    items: { page: RoutePage; label: string; desc: string; icon: typeof CheckSquare }[];
  }[] = [
    {
      title: 'Modul Utama',
      items: [
        { page: 'tasks', label: 'Task Center', desc: `${state.tasks.filter((t) => !t.done && !t.archived).length} tugas aktif`, icon: CheckSquare },
        { page: 'skills', label: 'Skill Development', desc: `${state.skills.length} skill aktif`, icon: Award },
        { page: 'jars', label: 'Memory Jars', desc: `${state.jars.reduce((s, j) => s + j.entries.length, 0)} kenangan`, icon: Sparkles },
        { page: 'money', label: 'Money & Piggy Bank', desc: `${state.piggyBanks.length} celengan`, icon: Wallet },
      ],
    },
    {
      title: 'Pertumbuhan & Perencanaan',
      items: [
        { page: 'habits', label: 'Habit Tracker', desc: `${state.habits.length} kebiasaan`, icon: Repeat },
        { page: 'goals', label: 'Goal Center', desc: `${state.goals.length} tujuan`, icon: Target },
        { page: 'projects', label: 'Project Center', desc: `${state.projects.length} proyek`, icon: FolderKanban },
        { page: 'calendar', label: 'Life Calendar', desc: 'Kalender terpadu', icon: CalendarDays },
        { page: 'mood', label: 'Mood & Energy', desc: `${state.moods.length} catatan`, icon: Smile },
        { page: 'timeline', label: 'Life Timeline', desc: 'Garis waktu kehidupan', icon: History },
      ],
    },
    {
      title: 'Personal & Pengaturan',
      items: [
        { page: 'profile', label: 'Profile & Biodata', desc: state.profile.fullName || 'Lengkapi profil opsional', icon: User },
        { page: 'account', label: 'Account Settings', desc: 'Password, pemulihan, auto-lock, logout', icon: ShieldCheck },
        { page: 'wallpaper', label: 'Wallpaper & Tema', desc: state.settings.theme === 'dark' ? 'Dark mode' : 'Light mode', icon: Palette },
        { page: 'settings', label: 'Data & Pengaturan', desc: 'Backup, ekspor, HTML offline', icon: Settings },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <BackHeader
        title="More"
        subtitle="Seluruh modul tambahan, profil pribadi, personalisasi, dan pengaturan lokal"
      />

      {groups.map((grp) => (
        <section key={grp.title} className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-[#526673] dark:text-[#9fb2be] px-1">
            {grp.title}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {grp.items.map((item) => (
              <button
                key={item.page}
                type="button"
                onClick={() => onNavigate(item.page)}
                className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-[#142029] border border-[#14232c]/[0.07] dark:border-white/[0.08] hover:border-[var(--accent)]/40 text-left transition-all active:scale-[0.99] min-h-[68px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                    <item.icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-semibold text-sm text-[#14232c] dark:text-[#e8eef2] truncate">
                      {item.label}
                    </p>
                    <p className="text-xs text-[#6c808c] truncate">{item.desc}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#94a8b3] shrink-0" />
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ==================== PROFILE & BIODATA ==================== */
export function ProfilePage({
  state,
  avatarUrl,
  onBack,
  onOpenAccountSettings,
  onSaveProfile,
  onAvatarChange,
  onToast,
}: {
  state: AppState;
  avatarUrl: string | null;
  onBack: () => void;
  onOpenAccountSettings?: () => void;
  onSaveProfile: (profile: UserProfile) => void;
  onAvatarChange: (url: string | null) => void;
  onToast: (m: string) => void;
}) {
  const [form, setForm] = useState<UserProfile>({ ...state.profile });
  const [confirmClear, setConfirmClear] = useState(false);

  const handleUploadAvatar = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await compressImageFile(file, 512, 0.8);
      if (await saveMedia('profile_avatar', url)) {
        onAvatarChange(url);
        const next = { ...form, hasAvatar: true };
        setForm(next);
        onSaveProfile(next);
        onToast('Foto profil diperbarui.');
      }
    } catch {
      onToast('Gagal membaca foto profil.');
    }
  };

  return (
    <div className="space-y-5">
      <BackHeader
        title="Profile & Biodata"
        subtitle="Seluruh data bersifat opsional, tersimpan lokal, dan bebas diedit atau dihapus"
        onBack={onBack}
        action={
          onOpenAccountSettings ? (
            <Button size="sm" variant="secondary" onClick={onOpenAccountSettings}>
              <ShieldCheck className="w-4 h-4" />
              Account Settings
            </Button>
          ) : undefined
        }
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 mb-5 border-b border-[#14232c]/[0.06] dark:border-white/[0.07]">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Foto profil" className="w-20 h-20 rounded-full object-cover border border-[#14232c]/10" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-[var(--accent)] text-white flex items-center justify-center font-display text-2xl font-bold shrink-0">
              {(form.nickname || form.fullName || 'M').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="space-y-2">
            <p className="font-display font-bold text-[#14232c] dark:text-[#e8eef2]">Foto Profil</p>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#e9eff2] dark:bg-[#1b2a35] text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Pilih Foto
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadAvatar(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {avatarUrl && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    await deleteMedia('profile_avatar');
                    onAvatarChange(null);
                    const next = { ...form, hasAvatar: false };
                    setForm(next);
                    onSaveProfile(next);
                    onToast('Foto profil dihapus.');
                  }}
                >
                  Hapus Foto
                </Button>
              )}
            </div>
          </div>
        </div>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveProfile(form);
            onToast('Biodata berhasil disimpan.');
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nama lengkap">
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </Field>
            <Field label="Nama panggilan">
              <Input value={form.nickname} onChange={(e) => setForm({ ...form, nickname: e.target.value })} />
            </Field>
            <Field label="Tanggal lahir">
              <Input type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
            </Field>
            <Field label="Jenis kelamin (opsional)">
              <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="">Tidak disebutkan</option>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </Select>
            </Field>
            <Field label="Kota">
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </Field>
            <Field label="Email (opsional)">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Sekolah / Institusi">
              <Input value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })} />
            </Field>
            <Field label="Kelas / Jurusan">
              <Input value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} />
            </Field>
          </div>
          <Field label="Tentang diri sendiri">
            <Textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Hobi">
              <Input value={form.hobbies} onChange={(e) => setForm({ ...form, hobbies: e.target.value })} />
            </Field>
            <Field label="Minat">
              <Input value={form.interests} onChange={(e) => setForm({ ...form, interests: e.target.value })} />
            </Field>
            <Field label="Skill utama">
              <Input value={form.skillsSummary} onChange={(e) => setForm({ ...form, skillsSummary: e.target.value })} />
            </Field>
            <Field label="Tujuan pribadi">
              <Input value={form.personalGoals} onChange={(e) => setForm({ ...form, personalGoals: e.target.value })} />
            </Field>
          </div>
          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button variant="danger" type="button" onClick={() => setConfirmClear(true)}>
              Hapus Biodata
            </Button>
            <Button type="submit" size="lg">
              Simpan Biodata
            </Button>
          </div>
        </form>
      </Card>

      <ConfirmDialog
        open={confirmClear}
        title="Hapus seluruh biodata?"
        message="Semua kolom biodata pribadi akan dikosongkan. Foto profil tetap bisa dihapus terpisah."
        confirmLabel="Kosongkan"
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          const empty: UserProfile = {
            fullName: '',
            nickname: '',
            birthDate: '',
            gender: '',
            city: '',
            email: '',
            school: '',
            className: '',
            bio: '',
            hobbies: '',
            interests: '',
            skillsSummary: '',
            personalGoals: '',
            hasAvatar: form.hasAvatar,
          };
          setForm(empty);
          onSaveProfile(empty);
          setConfirmClear(false);
          onToast('Biodata dikosongkan.');
        }}
      />
    </div>
  );
}

/* ==================== WALLPAPER & PERSONALIZATION ==================== */
export function WallpaperPage({
  state,
  customWallpaperUrl,
  onBack,
  onUpdateSettings,
  onWallpaperChange,
  onToast,
}: {
  state: AppState;
  customWallpaperUrl: string | null;
  onBack: () => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onWallpaperChange: (url: string | null) => void;
  onToast: (m: string) => void;
}) {
  const preset = WALLPAPER_PRESETS.find((p) => p.id === state.settings.wallpaperPreset) || WALLPAPER_PRESETS[0];
  const overlayAlpha = state.settings.wallpaperOverlay;
  const previewStyle: React.CSSProperties = customWallpaperUrl
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(13,21,27,${overlayAlpha * 0.6}) 0%, rgba(13,21,27,${Math.min(0.92, overlayAlpha + 0.28)}) 100%), url("${customWallpaperUrl}")`,
        backgroundSize: 'cover',
        backgroundPosition: state.settings.wallpaperPosition,
      }
    : {
        backgroundImage: `linear-gradient(180deg, rgba(10,18,24,${overlayAlpha * 0.35}) 0%, rgba(10,18,24,${Math.min(0.85, overlayAlpha + 0.12)}) 100%), ${preset.background}`,
      };

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 1600, 0.82);
      if (await saveMedia('custom_wallpaper', dataUrl)) {
        onWallpaperChange(dataUrl);
        onUpdateSettings({ hasCustomWallpaper: true });
        onToast('Wallpaper kustom tersimpan di IndexedDB.');
      } else {
        onToast('Gagal menyimpan wallpaper.');
      }
    } catch {
      onToast('Gambar wallpaper tidak dapat dibaca.');
    }
  };

  return (
    <div className="space-y-5">
      <BackHeader
        title="Wallpaper & Personalisasi"
        subtitle="Tema terang/gelap, warna aksen, dan wallpaper galeri tersimpan offline"
        onBack={onBack}
      />

      {/* Live preview */}
      <div
        style={previewStyle}
        className="rounded-3xl p-6 min-h-[180px] flex flex-col justify-between text-white shadow-sm"
      >
        <p className="text-xs text-white/80">Pratinjau keterbacaan teks · Life Clock</p>
        <div>
          <p className="font-display text-4xl font-bold tabular-nums">16:42:10</p>
          <p className="text-xs text-white/85 mt-1">
            Pastikan teks tetap jelas di atas wallpaper terang maupun gelap.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <Card className="space-y-4">
          <h3 className="font-display font-bold">Mode Tampilan & Aksen</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { id: 'light', label: 'Light Mode', icon: Sun },
                { id: 'dark', label: 'Dark Mode', icon: Moon },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: m.id })}
                className={`flex items-center justify-center gap-2 py-3 min-h-[48px] rounded-xl text-sm font-medium border transition-colors ${
                  state.settings.theme === m.id
                    ? 'bg-[var(--accent)] text-white border-transparent'
                    : 'bg-[#f4f7f9] dark:bg-[#0f1920] border-transparent text-[#526673] dark:text-[#9fb2be]'
                }`}
              >
                <m.icon className="w-4 h-4" />
                {m.label}
              </button>
            ))}
          </div>

          <Field label="Warna aksen">
            <div className="grid grid-cols-3 gap-2">
              {ACCENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ accent: opt.id as AccentColor })}
                  className={`flex items-center gap-2 px-3 py-2.5 min-h-[44px] rounded-xl border text-xs font-medium ${
                    state.settings.accent === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[#14232c]/[0.08] dark:border-white/[0.08] text-[#3c505c] dark:text-[#b2c4cf]'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: opt.swatch }} />
                  {opt.label}
                </button>
              ))}
            </div>
          </Field>
        </Card>

        <Card className="space-y-4">
          <h3 className="font-display font-bold">Wallpaper Galeri & Overlay</h3>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--accent)] text-white text-sm font-medium cursor-pointer">
              <Image className="w-4 h-4" />
              {customWallpaperUrl ? 'Ganti Wallpaper' : 'Upload dari Galeri'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {customWallpaperUrl && (
              <Button
                variant="danger"
                onClick={async () => {
                  await deleteMedia('custom_wallpaper');
                  onWallpaperChange(null);
                  onUpdateSettings({ hasCustomWallpaper: false });
                  onToast('Wallpaper kustom dihapus.');
                }}
              >
                Hapus
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={async () => {
                await deleteMedia('custom_wallpaper');
                onWallpaperChange(null);
                onUpdateSettings({
                  hasCustomWallpaper: false,
                  wallpaperPreset: 'alpine-fjord',
                  wallpaperOverlay: 0.48,
                  wallpaperPosition: 'center',
                });
                onToast('Wallpaper direset ke bawaan.');
              }}
            >
              Reset Bawaan
            </Button>
          </div>

          <Field label="Tingkat gelap overlay" hint={`${Math.round(overlayAlpha * 100)}%`}>
            <input
              type="range"
              min={0.2}
              max={0.85}
              step={0.05}
              value={overlayAlpha}
              onChange={(e) => onUpdateSettings({ wallpaperOverlay: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </Field>

          <Field label="Posisi gambar">
            <div className="grid grid-cols-3 gap-2">
              {(['top', 'center', 'bottom'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => onUpdateSettings({ wallpaperPosition: pos })}
                  className={`py-2 min-h-[40px] rounded-xl text-xs font-medium capitalize ${
                    state.settings.wallpaperPosition === pos
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[#f4f7f9] dark:bg-[#0f1920] text-[#526673] dark:text-[#9fb2be]'
                  }`}
                >
                  {pos === 'top' ? 'Atas' : pos === 'center' ? 'Tengah' : 'Bawah'}
                </button>
              ))}
            </div>
          </Field>
        </Card>
      </div>

      <Card className="space-y-3">
        <h3 className="font-display font-bold">Preset Bawaan Offline</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {WALLPAPER_PRESETS.map((p) => {
            const active = !customWallpaperUrl && state.settings.wallpaperPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={async () => {
                  if (customWallpaperUrl) {
                    await deleteMedia('custom_wallpaper');
                    onWallpaperChange(null);
                  }
                  onUpdateSettings({ wallpaperPreset: p.id, hasCustomWallpaper: false });
                }}
                className={`rounded-2xl overflow-hidden text-left border-2 transition-all ${
                  active ? 'border-[var(--accent)]' : 'border-transparent'
                }`}
              >
                <div className="h-20" style={{ backgroundImage: p.background }} />
                <div className="p-2.5 bg-[#f4f7f9] dark:bg-[#0f1920]">
                  <p className="text-xs font-semibold truncate">{p.name}</p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ==================== SETTINGS, BACKUP & EXPORT ==================== */
export function SettingsPage({
  state,
  onBack,
  onUpdateSettings,
  onImportState,
  onStripDemo,
  onMigrateV1,
  onResetAll,
  onToast,
}: {
  state: AppState;
  onBack: () => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onImportState: (next: AppState, media?: Record<string, string>) => Promise<void>;
  onStripDemo: () => void;
  onMigrateV1: () => void;
  onResetAll: () => void;
  onToast: (m: string) => void;
}) {
  const [mediaKB, setMediaKB] = useState(0);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{ state: AppState; media?: Record<string, string> } | null>(null);

  useEffect(() => {
    estimateMediaUsageKB().then(setMediaKB);
  }, [state]);

  const demoCount = countDemoItems(state);
  const hasLegacy = detectLegacyV1();
  const lsKB = Math.round((JSON.stringify(state).length * 2) / 1024);

  const exportBackupJSON = async (includeMedia: boolean) => {
    const media = includeMedia ? await getAllMediaEntries() : undefined;
    const payload = {
      app: 'myLiFEOS',
      version: 2,
      exportedAt: new Date().toISOString(),
      state,
      ...(media ? { media } : {}),
    };
    downloadTextFile(`myLiFEOS-backup-${todayISO()}.json`, JSON.stringify(payload), 'application/json');
    onToast(includeMedia ? 'Backup JSON lengkap (+ media) berhasil diunduh.' : 'Backup JSON ringan berhasil diunduh.');
  };

  const exportCSVTransactions = () => {
    const header = ['Tanggal', 'Jenis', 'Keterangan', 'Kategori', 'Nominal', 'Catatan'];
    const rows = state.transactions.map((t) =>
      [t.date, t.type, t.title, t.category, t.amount, t.note].map(escapeCSV).join(',')
    );
    downloadTextFile(`myLiFEOS-transaksi-${todayISO()}.csv`, [header.join(','), ...rows].join('\n'), 'text/csv');
    onToast('CSV transaksi diekspor.');
  };

  const exportCSVSessions = () => {
    const header = ['Mulai', 'Selesai', 'Mode', 'Catatan'];
    const rows = state.sessions.map((s) =>
      [new Date(s.start).toISOString(), new Date(s.end).toISOString(), s.modeName, s.note].map(escapeCSV).join(',')
    );
    downloadTextFile(`myLiFEOS-sesi-${todayISO()}.csv`, [header.join(','), ...rows].join('\n'), 'text/csv');
    onToast('CSV sesi waktu diekspor.');
  };

  const exportCSVTasks = () => {
    const header = ['Judul', 'Jenis', 'Prioritas', 'Deadline', 'Status', 'Arsip'];
    const rows = state.tasks.map((t) =>
      [t.title, t.type, t.priority, t.deadline, t.done ? 'Selesai' : 'Aktif', t.archived ? 'Ya' : 'Tidak']
        .map(escapeCSV)
        .join(',')
    );
    downloadTextFile(`myLiFEOS-tugas-${todayISO()}.csv`, [header.join(','), ...rows].join('\n'), 'text/csv');
    onToast('CSV tugas diekspor.');
  };

  const handleRestoreFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { state?: unknown; media?: Record<string, string> };
      const validated = validateBackupPayload(parsed);
      if (!validated) {
        onToast('File backup tidak valid atau total alokasi melebihi 24 jam.');
        return;
      }
      setPendingRestore({ state: validated, media: parsed.media });
    } catch {
      onToast('Gagal membaca file JSON backup.');
    }
  };

  return (
    <div className="space-y-5">
      <BackHeader
        title="Data & Pengaturan"
        subtitle="Penyimpanan lokal offline-first, backup/restore JSON, ekspor CSV, dan unduh file HTML mandiri"
        onBack={onBack}
      />

      {/* Standalone HTML Export & Offline Install */}
      <Card className="space-y-3 border-[var(--accent)]/35">
        <div className="space-y-1">
          <p className="font-display font-bold text-[#14232c] dark:text-[#e8eef2]">
            Instal Offline & File myLiFEOS_1.1.0.html
          </p>
          <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
            Setelah diinstal sebagai PWA, seluruh file tersimpan di HP dan berjalan offline. Atau unduh file tunggal myLiFEOS_1.1.0.html (lengkap dengan sistem akun & autentikasi).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton />
          <a
            href="/myLiFEOS_1.1.0.html"
            download="myLiFEOS_1.1.0.html"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#e9eff2] dark:bg-[#1b2a35] hover:bg-[#dce5e9] dark:hover:bg-[#243643] text-[#14232c] dark:text-[#e8eef2] text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            <FileDown className="w-4 h-4" />
            Unduh myLiFEOS_1.1.0.html
          </a>
        </div>
      </Card>

      {/* General Settings */}
      <Card className="space-y-4">
        <h3 className="font-display font-bold">Pengaturan Umum</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Awal siklus harian 24 jam">
            <Select
              value={state.settings.cycleStartHour}
              onChange={(e) => onUpdateSettings({ cycleStartHour: Number(e.target.value) })}
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Simbol mata uang">
            <Select
              value={state.settings.currencySymbol}
              onChange={(e) => onUpdateSettings({ currencySymbol: e.target.value })}
            >
              <option value="Rp">Rp (Rupiah)</option>
              <option value="$">$ (USD)</option>
              <option value="€">€ (EUR)</option>
              <option value="RM">RM (MYR)</option>
            </Select>
          </Field>
        </div>
      </Card>

      {/* Storage & Backup */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[var(--accent)]" />
            Penyimpanan Lokal & Backup
          </h3>
          <span className="text-xs text-[#6c808c] tabular-nums">
            Data ~{lsKB} KB · Media ~{mediaKB} KB
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => exportBackupJSON(true)}>
            <Download className="w-4 h-4" />
            Backup JSON (+ Foto)
          </Button>
          <Button variant="secondary" onClick={() => exportBackupJSON(false)}>
            Backup JSON Ringan
          </Button>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#e9eff2] dark:bg-[#1b2a35] text-sm font-medium cursor-pointer hover:opacity-90">
            <Upload className="w-4 h-4" />
            Restore JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                handleRestoreFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="pt-3 border-t border-[#14232c]/[0.06] dark:border-white/[0.07] space-y-2">
          <p className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">Ekspor CSV</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={exportCSVTransactions}>CSV Transaksi</Button>
            <Button size="sm" variant="secondary" onClick={exportCSVSessions}>CSV Sesi Waktu</Button>
            <Button size="sm" variant="secondary" onClick={exportCSVTasks}>CSV Tugas</Button>
          </div>
        </div>
      </Card>

      {/* Migration & Demo cleanup */}
      <Card className="space-y-4">
        <h3 className="font-display font-bold">Data Demo, Migrasi & Reset</h3>
        {hasLegacy && (
          <div className="p-3.5 rounded-xl bg-[var(--accent-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--accent-text)]">Data myLiFEOS 1.0.0 terdeteksi</p>
              <p className="text-xs text-[#3c505c] dark:text-[#b2c4cf]">
                Impor tugas, jurnal, toples, transaksi, dan profil dari versi lama.
              </p>
            </div>
            <Button size="sm" onClick={onMigrateV1}>
              Migrasi v1
            </Button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={demoCount === 0} onClick={() => setConfirmDemo(true)}>
            <Trash2 className="w-4 h-4" />
            Hapus Semua Data Demo ({demoCount})
          </Button>
          <Button variant="danger" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="w-4 h-4" />
            Reset Semua Data
          </Button>
        </div>
      </Card>

      {/* Architecture honesty note */}
      <Card className="space-y-1.5 text-xs text-[#526673] dark:text-[#9fb2be]">
        <p className="font-semibold text-[#14232c] dark:text-[#e8eef2] flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-[var(--accent)]" />
          Catatan Arsitektur Offline & Android (Capacitor)
        </p>
        <p>
          Seluruh fitur inti berjalan 100% lokal menggunakan LocalStorage dan IndexedDB dengan perhitungan timer berbasis timestamp. Fitur native seperti notifikasi latar belakang, alarm sistem, dan keamanan biometrik memerlukan integrasi native saat dikemas menjadi APK Android dengan Capacitor.
        </p>
      </Card>

      <ConfirmDialog
        open={confirmDemo}
        title="Hapus semua data demo?"
        message={`Sebanyak ${demoCount} item berlabel Demo akan dihapus tanpa mengganggu data pribadimu. Data demo tidak akan dibuat ulang secara otomatis.`}
        confirmLabel="Hapus Data Demo"
        danger
        onCancel={() => setConfirmDemo(false)}
        onConfirm={() => {
          onStripDemo();
          setConfirmDemo(false);
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Reset seluruh data?"
        message="Semua data lokal (tugas, jurnal, foto, transaksi, celengan, skill, dan profil) akan dihapus secara permanen. Pastikan kamu sudah mengunduh backup JSON."
        confirmLabel="Reset Permanen"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          onResetAll();
          setConfirmReset(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        title="Pulihkan backup JSON?"
        message="Seluruh data saat ini akan digantikan oleh isi file backup yang dipilih."
        confirmLabel="Pulihkan Sekarang"
        onCancel={() => setPendingRestore(null)}
        onConfirm={async () => {
          if (pendingRestore) {
            await onImportState(pendingRestore.state, pendingRestore.media);
            onToast('Backup berhasil dipulihkan.');
          }
          setPendingRestore(null);
        }}
      />
    </div>
  );
}

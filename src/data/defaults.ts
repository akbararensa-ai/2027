import type { AccentColor, AllocationCategory, AllocationPreset, AppState } from '../types';
import { nowTimeHHMM, todayISO } from '../utils/time';

export const STORAGE_KEY = 'myLiFEOS-v2';
export const LEGACY_V1_KEY = 'myLiFEOS-v1';

export const CATEGORY_COLORS = [
  '#0d7c80',
  '#1d648a',
  '#2d6a4f',
  '#4f6d7a',
  '#b45309',
  '#9f1239',
  '#526673',
  '#0f766e',
  '#0369a1',
  '#3f6212',
];

export const CATEGORY_ICONS = [
  'moon',
  'coffee',
  'code',
  'book',
  'dumbbell',
  'compass',
  'sun',
  'briefcase',
  'music',
  'heart',
  'graduation',
  'clock',
];

export const ACCENT_OPTIONS: { id: AccentColor; label: string; swatch: string }[] = [
  { id: 'teal', label: 'Teal', swatch: '#0d7c80' },
  { id: 'ocean', label: 'Ocean', swatch: '#1d648a' },
  { id: 'forest', label: 'Forest', swatch: '#2d6a4f' },
  { id: 'slate', label: 'Slate', swatch: '#334e68' },
  { id: 'amber', label: 'Amber', swatch: '#b45309' },
  { id: 'rose', label: 'Rose', swatch: '#9f1239' },
];

export const WALLPAPER_PRESETS: {
  id: string;
  name: string;
  subtitle: string;
  background: string;
}[] = [
  {
    id: 'alpine-fjord',
    name: 'Alpine Fjord',
    subtitle: 'Kabut pagi & biru laut tenang',
    background:
      'radial-gradient(ellipse at 78% 22%, rgba(163, 211, 214, 0.42), transparent 55%), radial-gradient(ellipse at 18% 85%, rgba(13, 124, 128, 0.35), transparent 50%), linear-gradient(155deg, #0d212b 0%, #1b3b4b 45%, #376170 78%, #85a6b0 100%)',
  },
  {
    id: 'coastal-mist',
    name: 'Coastal Mist',
    subtitle: 'Horizon samudra lembut',
    background:
      'radial-gradient(ellipse at 20% 25%, rgba(203, 224, 232, 0.36), transparent 52%), linear-gradient(170deg, #102a38 0%, #244f63 52%, #0d7c80 100%)',
  },
  {
    id: 'pine-ridge',
    name: 'Pine Ridge',
    subtitle: 'Hutan pinus & udara segar',
    background:
      'radial-gradient(ellipse at 85% 15%, rgba(186, 218, 200, 0.3), transparent 50%), linear-gradient(160deg, #0f1f1c 0%, #1c3a33 50%, #2d6a4f 100%)',
  },
  {
    id: 'dusk-slate',
    name: 'Dusk Slate',
    subtitle: 'Malam minimalis biru arang',
    background:
      'radial-gradient(ellipse at 70% 10%, rgba(148, 163, 184, 0.25), transparent 45%), linear-gradient(145deg, #0b1218 0%, #182936 55%, #2b4557 100%)',
  },
  {
    id: 'warm-horizon',
    name: 'Warm Horizon',
    subtitle: 'Senja lembut di tepi bukit',
    background:
      'radial-gradient(ellipse at 75% 28%, rgba(245, 198, 138, 0.32), transparent 52%), linear-gradient(165deg, #1c242b 0%, #3d3e40 50%, #8c6343 100%)',
  },
];

export const DEFAULT_ALLOCATIONS: AllocationCategory[] = [
  { id: 'sleep', name: 'Sleep', hours: 8, color: '#243b53', icon: 'moon', order: 0, isSleep: true, isDefault: true },
  { id: 'needs', name: 'Daily Needs', hours: 3, color: '#4f6d7a', icon: 'coffee', order: 1, isDefault: true },
  { id: 'skill', name: 'Skill Learning', hours: 1, color: '#0d7c80', icon: 'code', order: 2, isDefault: true },
  { id: 'journal', name: 'Journaling', hours: 1, color: '#1d648a', icon: 'book', order: 3, isDefault: true },
  { id: 'exercise', name: 'Exercise', hours: 1, color: '#2d6a4f', icon: 'dumbbell', order: 4, isDefault: true },
  { id: 'outdoor', name: 'Outdoor Activity', hours: 2, color: '#b45309', icon: 'compass', order: 5, isDefault: true },
  { id: 'free', name: 'Free Time', hours: 8, color: '#6c808c', icon: 'sun', order: 6, isDefault: true },
];

export const DEFAULT_PRESETS: AllocationPreset[] = [
  {
    id: 'preset-standard',
    name: 'Standar 24 Jam',
    description: 'Fondasi seimbang myLiFEOS',
    allocations: DEFAULT_ALLOCATIONS.map((c) => ({ ...c })),
  },
  {
    id: 'preset-school',
    name: 'Hari Sekolah',
    description: 'Fokus kelas, belajar & istirahat',
    allocations: [
      { id: 'sleep', name: 'Sleep', hours: 7.5, color: '#243b53', icon: 'moon', order: 0, isSleep: true, isDefault: true },
      { id: 'needs', name: 'Daily Needs', hours: 2.5, color: '#4f6d7a', icon: 'coffee', order: 1, isDefault: true },
      { id: 'school', name: 'Sekolah', hours: 6.5, color: '#334e68', icon: 'graduation', order: 2 },
      { id: 'skill', name: 'Skill Learning', hours: 1.5, color: '#0d7c80', icon: 'code', order: 3, isDefault: true },
      { id: 'journal', name: 'Journaling', hours: 0.5, color: '#1d648a', icon: 'book', order: 4, isDefault: true },
      { id: 'exercise', name: 'Exercise', hours: 1, color: '#2d6a4f', icon: 'dumbbell', order: 5, isDefault: true },
      { id: 'outdoor', name: 'Outdoor Activity', hours: 1, color: '#b45309', icon: 'compass', order: 6, isDefault: true },
      { id: 'free', name: 'Free Time', hours: 3.5, color: '#6c808c', icon: 'sun', order: 7, isDefault: true },
    ],
  },
  {
    id: 'preset-holiday',
    name: 'Hari Libur',
    description: 'Waktu bebas, eksplorasi & pemulihan',
    allocations: [
      { id: 'sleep', name: 'Sleep', hours: 8.5, color: '#243b53', icon: 'moon', order: 0, isSleep: true, isDefault: true },
      { id: 'needs', name: 'Daily Needs', hours: 3, color: '#4f6d7a', icon: 'coffee', order: 1, isDefault: true },
      { id: 'skill', name: 'Skill Learning', hours: 1, color: '#0d7c80', icon: 'code', order: 2, isDefault: true },
      { id: 'journal', name: 'Journaling', hours: 1, color: '#1d648a', icon: 'book', order: 3, isDefault: true },
      { id: 'exercise', name: 'Exercise', hours: 1, color: '#2d6a4f', icon: 'dumbbell', order: 4, isDefault: true },
      { id: 'outdoor', name: 'Outdoor Activity', hours: 3.5, color: '#b45309', icon: 'compass', order: 5, isDefault: true },
      { id: 'free', name: 'Free Time', hours: 6, color: '#6c808c', icon: 'sun', order: 6, isDefault: true },
    ],
  },
];

export const TRANSACTION_CATEGORIES = {
  income: ['Uang Saku', 'Gaji', 'Freelance', 'Hadiah', 'Bonus', 'Lainnya'],
  expense: ['Makan & Minum', 'Transportasi', 'Belajar', 'Hobi & Hiburan', 'Kebutuhan Harian', 'Kesehatan', 'Lainnya'],
};

export const JOURNAL_CATEGORIES = ['Refleksi', 'Harian', 'Weekly Journal', 'Ide', 'Pelajaran', 'Perjalanan'];

export const MOOD_LABELS = ['Berat', 'Kurang', 'Netral', 'Baik', 'Sangat Baik'];

export function createSeedState(includeDemo = true): AppState {
  const today = todayISO();
  const time = nowTimeHHMM();
  const now = Date.now();
  const morningStart = new Date();
  morningStart.setHours(0, 0, 0, 0);
  const sleepStart = morningStart.getTime() - 2 * 3600000; // 22:00 prev night
  const sleepEnd = morningStart.getTime() + 6 * 3600000; // 06:00 today
  const skillStart = morningStart.getTime() + 9 * 3600000;
  const skillEnd = skillStart + 35 * 60000;

  return {
    version: 2,
    allocations: DEFAULT_ALLOCATIONS.map((c) => ({ ...c })),
    presets: DEFAULT_PRESETS.map((p) => ({
      ...p,
      allocations: p.allocations.map((a) => ({ ...a })),
    })),
    sessions: includeDemo
      ? [
          {
            id: 'demo_sess_sleep',
            modeId: 'sleep',
            modeName: 'Sleep',
            start: sleepStart,
            end: Math.min(sleepEnd, now),
            pausedMs: 0,
            note: 'Tidur nyenyak (Demo)',
            sleepQuality: 4,
            isDemo: true,
          },
          ...(now > skillStart
            ? [
                {
                  id: 'demo_sess_skill',
                  modeId: 'skill',
                  modeName: 'Skill Learning',
                  skillId: 'demo_skill_en',
                  start: skillStart,
                  end: Math.min(skillEnd, now),
                  pausedMs: 0,
                  note: 'Latihan membaca artikel teknis bahasa Inggris (Demo)',
                  isDemo: true,
                },
              ]
            : []),
        ]
      : [],
    activeSession: null,
    sleepState: { active: null, targetHours: 8 },
    tasks: includeDemo
      ? [
          {
            id: 'demo_task_perm',
            title: 'Belajar skill minimal 1 jam',
            type: 'Permanent',
            modeId: 'skill',
            priority: 'High',
            deadline: '',
            reminderTime: '19:00',
            description: 'Rutinitas harian untuk menjaga konsistensi pengembangan diri.',
            subtasks: [
              { id: 'demo_st_1', title: 'Review catatan kemarin (10 menit)', done: true },
              { id: 'demo_st_2', title: 'Praktik inti (45 menit)', done: false },
            ],
            done: false,
            archived: false,
            lastRolloverStamp: today,
            completionHistory: [],
            createdAt: now - 86400000,
            isDemo: true,
          },
          {
            id: 'demo_task_temp',
            title: 'Rapikan meja belajar & arsip catatan',
            type: 'Temporary',
            modeId: 'needs',
            priority: 'Medium',
            deadline: today,
            reminderTime: '',
            description: 'Contoh tugas sementara yang masuk arsip setelah selesai.',
            subtasks: [],
            done: false,
            archived: false,
            completionHistory: [],
            createdAt: now - 3600000,
            isDemo: true,
          },
        ]
      : [],
    notes: includeDemo
      ? [
          {
            id: 'demo_note_1',
            title: 'Memulai sistem 24 jam myLiFEOS',
            date: today,
            time,
            body: 'Hari ini aku mulai menata 24 jam dengan lebih sadar. Bukan untuk terus memaksakan produktivitas, melainkan supaya tidur, belajar, olahraga, dan waktu bebas berjalan seimbang.',
            checklist: [
              { id: 'demo_cl_1', text: 'Atur target 24 jam sesuai rutinitas', done: true },
              { id: 'demo_cl_2', text: 'Tulis refleksi singkat malam nanti', done: false },
            ],
            category: 'Refleksi',
            tags: ['awal', 'rutinitas'],
            favorite: true,
            archived: false,
            photoIds: [],
            updatedAt: now,
            createdAt: now,
            isDemo: true,
          },
        ]
      : [],
    journalDraft: null,
    jars: [
      {
        id: 'jar_happiness',
        name: 'Happiness Jar',
        description: 'Momen kecil yang membawa rasa senang dan syukur.',
        color: '#0d7c80',
        icon: 'sun',
        entries: includeDemo
          ? [
              {
                id: 'demo_jar_e1',
                title: 'Pagi yang tenang',
                body: 'Berhasil bangun tepat waktu dan menikmati udara segar tanpa terburu-buru.',
                date: today,
                createdAt: now,
                isDemo: true,
              },
            ]
          : [],
        createdAt: now,
      },
      {
        id: 'jar_memory',
        name: 'Memory Jar',
        description: 'Kenangan berharga yang ingin selalu diingat.',
        color: '#1d648a',
        icon: 'heart',
        entries: [],
        createdAt: now,
      },
      {
        id: 'jar_achievement',
        name: 'Achievement Jar',
        description: 'Pencapaian besar maupun langkah kecil yang patut dirayakan.',
        color: '#2d6a4f',
        icon: 'graduation',
        entries: [],
        createdAt: now,
      },
      {
        id: 'jar_future',
        name: 'Future Jar',
        description: 'Time Capsule & pesan untuk diri sendiri di masa depan.',
        color: '#b45309',
        icon: 'clock',
        entries: [],
        createdAt: now,
      },
    ],
    skills: includeDemo
      ? [
          {
            id: 'demo_skill_en',
            name: 'English',
            description: 'Meningkatkan reading comprehension dan speaking percaya diri.',
            dailyTargetMinutes: 30,
            weeklyTargetHours: 3.5,
            monthlyTargetHours: 14,
            color: '#0d7c80',
            notes: 'Fokus 10 kosakata baru per hari dan shadowing 10 menit.',
            roadmap: [
              { id: 'demo_rm_1', title: 'Konsisten baca artikel 15 menit/hari', done: true, completedDate: today },
              { id: 'demo_rm_2', title: 'Ringkas 1 video edukasi dengan bahasa sendiri', done: false },
              { id: 'demo_rm_3', title: 'Rekam latihan speaking 5 menit tanpa teks', done: false },
            ],
            proofs: [],
            createdAt: now,
            isDemo: true,
          },
          {
            id: 'demo_skill_prog',
            name: 'Programming',
            description: 'Membangun fondasi logika dan antarmuka aplikasi mobile/web.',
            dailyTargetMinutes: 30,
            weeklyTargetHours: 3.5,
            monthlyTargetHours: 14,
            color: '#1d648a',
            notes: 'Latihan proyek kecil setiap minggu.',
            roadmap: [
              { id: 'demo_rm_4', title: 'Pahami struktur state & penyimpanan lokal', done: true, completedDate: today },
              { id: 'demo_rm_5', title: 'Selesaikan 1 mini-project tanpa tutorial penuh', done: false },
            ],
            proofs: [],
            createdAt: now,
            isDemo: true,
          },
        ]
      : [],
    transactions: includeDemo
      ? [
          {
            id: 'demo_tx_in',
            type: 'income',
            title: 'Uang saku bulanan',
            amount: 250000,
            category: 'Uang Saku',
            date: today,
            note: 'Contoh data pemasukan.',
            recurring: 'monthly',
            createdAt: now - 7200000,
            isDemo: true,
          },
          {
            id: 'demo_tx_out',
            type: 'expense',
            title: 'Makan siang & minum',
            amount: 25000,
            category: 'Makan & Minum',
            date: today,
            note: 'Contoh data pengeluaran.',
            recurring: 'none',
            createdAt: now - 3600000,
            isDemo: true,
          },
        ]
      : [],
    budgets: [
      { category: 'Makan & Minum', limit: 600000 },
      { category: 'Transportasi', limit: 200000 },
      { category: 'Belajar', limit: 150000 },
    ],
    piggyBanks: includeDemo
      ? [
          {
            id: 'demo_piggy_1',
            name: 'Dana Laptop Belajar',
            targetAmount: 5000000,
            currentAmount: 50000,
            targetDate: `${new Date().getFullYear() + 1}-06-01`,
            color: '#0d7c80',
            description: 'Tabungan jangka menengah untuk perangkat kerja & belajar.',
            history: [
              { id: 'demo_ph_1', type: 'deposit', amount: 50000, date: today, note: 'Setoran awal (Demo)' },
            ],
            createdAt: now,
            isDemo: true,
          },
        ]
      : [],
    habits: includeDemo
      ? [
          {
            id: 'demo_habit_1',
            name: 'Membaca 15 menit',
            category: 'Belajar',
            targetPerWeek: 5,
            color: '#0d7c80',
            note: 'Buku fiksi atau non-fiksi sebelum tidur.',
            completedDates: [today],
            createdAt: now,
            isDemo: true,
          },
        ]
      : [],
    goals: includeDemo
      ? [
          {
            id: 'demo_goal_1',
            title: 'Bangun rutinitas belajar skill konsisten',
            category: 'Skill',
            timeframe: 'Monthly',
            deadline: today,
            description: 'Akumulasi minimal 20 jam belajar dalam satu bulan tanpa mengorbankan jam tidur.',
            milestones: [
              { id: 'demo_gm_1', title: 'Selesaikan 5 hari pertama beruntun', done: true },
              { id: 'demo_gm_2', title: 'Capai 10 jam akumulasi', done: false },
              { id: 'demo_gm_3', title: 'Evaluasi hasil di Weekly Journal', done: false },
            ],
            manualProgress: 33,
            createdAt: now,
            isDemo: true,
          },
        ]
      : [],
    projects: includeDemo
      ? [
          {
            id: 'demo_proj_1',
            title: 'Portofolio Pribadi 2026',
            description: 'Kumpulan proyek belajar, catatan desain, dan dokumentasi karya.',
            status: 'Active',
            deadline: today,
            notes: 'Mulai dengan merapikan daftar proyek terbaik.',
            docs: [{ id: 'demo_pd_1', title: 'Outline Halaman', content: 'Profil, Karya Pilihan, Kontak.', addedAt: today }],
            createdAt: now,
            isDemo: true,
          },
        ]
      : [],
    moods: includeDemo
      ? [
          {
            id: 'demo_mood_1',
            date: today,
            time,
            mood: 4,
            energy: 4,
            focus: 3,
            sleepQuality: 4,
            note: 'Merasa lebih terarah setelah memetakan 24 jam.',
            createdAt: now,
            isDemo: true,
          },
        ]
      : [],
    profile: {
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
      hasAvatar: false,
    },
    settings: {
      theme: 'light',
      accent: 'teal',
      cycleStartHour: 0,
      wallpaperPreset: 'alpine-fjord',
      wallpaperOverlay: 0.48,
      wallpaperPosition: 'center',
      hasCustomWallpaper: false,
      demoDeleted: !includeDemo,
      currencySymbol: 'Rp',
    },
  };
}

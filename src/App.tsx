import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Clock,
  Grid2x2,
  Home,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {
  clearActiveSession,
  deleteAccountPermanently,
  getAccountById,
  getActiveSession,
  loadActiveAccountAppState,
  touchActiveSession,
  updateAccountMeta,
} from './auth/store';
import type { AccountRecord, SessionRecord } from './auth/types';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { Toast } from './components/UI';
import { createSeedState } from './data/defaults';
import { AccountSettingsPage } from './pages/AccountSettingsPage';
import { AuthScreen } from './pages/AuthPages';
import { HomePage } from './pages/HomePage';
import { JarsPage } from './pages/JarsPage';
import { JournalPage } from './pages/JournalPage';
import {
  CalendarPage,
  GoalsPage,
  HabitsPage,
  MoodPage,
  ProjectsPage,
  TimelinePage,
} from './pages/LifeModulesPage';
import { MoneyPage } from './pages/MoneyPage';
import { MorePage, ProfilePage, SettingsPage, WallpaperPage } from './pages/MoreProfileSettings';
import { ReportsPage } from './pages/ReportsPage';
import { SkillsPage } from './pages/SkillsPage';
import { TasksPage } from './pages/TasksPage';
import { TimePage } from './pages/TimePage';
import type {
  ActivitySession,
  AllocationCategory,
  AllocationPreset,
  AppSettings,
  AppState,
  GoalItem,
  HabitItem,
  JournalDraft,
  JournalNote,
  MemoryJar,
  MoneyTransaction,
  MoodEntry,
  PiggyBank,
  ProjectItem,
  RoutePage,
  SkillItem,
  TaskItem,
  UserProfile,
} from './types';
import { clearAllMedia, getMedia, saveMedia, setMediaNamespace } from './utils/idb';
import { migrateLegacyV1IntoState, saveAccountState, stripAllDemoData } from './utils/storage';
import { activeElapsedMs, todayISO, uid } from './utils/time';

const PRIMARY_NAV: { id: RoutePage; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'time', label: 'Time', icon: Clock },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'more', label: 'More', icon: Grid2x2 },
];

export default function App() {
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => setToast(msg), []);

  const [auth, setAuth] = useState<{
    account: AccountRecord | null;
    lockedAccount: AccountRecord | null;
    resumePage: RoutePage;
  }>(() => {
    const sess = getActiveSession();
    if (sess) {
      const acc = getAccountById(sess.accountId);
      if (acc) {
        if (acc.autoLockMinutes > 0 && Date.now() - sess.lastActiveAt > acc.autoLockMinutes * 60_000) {
          return { account: null, lockedAccount: acc, resumePage: 'home' };
        }
        setMediaNamespace(acc.id);
        return { account: acc, lockedAccount: null, resumePage: 'home' };
      }
      clearActiveSession();
    }
    return { account: null, lockedAccount: null, resumePage: 'home' };
  });

  const handleAuthenticated = useCallback(
    (account: AccountRecord, _session: SessionRecord) => {
      setMediaNamespace(account.id);
      setAuth((prev) => ({
        account,
        lockedAccount: null,
        resumePage: prev.lockedAccount?.id === account.id ? prev.resumePage : 'home',
      }));
      showToast(`Selamat datang, ${account.nickname || account.username}!`);
    },
    [showToast]
  );

  const handleLock = useCallback(
    (account: AccountRecord, currentPage: RoutePage) => {
      setAuth({ account: null, lockedAccount: account, resumePage: currentPage });
      showToast('Sesi dikunci otomatis untuk menjaga privasi.');
    },
    [showToast]
  );

  const handleLogout = useCallback(() => {
    clearActiveSession();
    setMediaNamespace('default');
    setAuth({ account: null, lockedAccount: null, resumePage: 'home' });
    showToast('Kamu telah logout.');
  }, [showToast]);

  const handleDeleteAccount = useCallback(
    async (accountId: string, isDemo?: boolean) => {
      await deleteAccountPermanently(accountId);
      setMediaNamespace('default');
      setAuth({ account: null, lockedAccount: null, resumePage: 'home' });
      showToast(isDemo ? 'Akun demo telah dihapus permanen.' : 'Akun dan seluruh datanya telah dihapus.');
    },
    [showToast]
  );

  const handleAccountUpdated = useCallback((updated: AccountRecord) => {
    setAuth((prev) =>
      prev.account?.id === updated.id ? { ...prev, account: updated } : prev
    );
  }, []);

  if (!auth.account) {
    return (
      <>
        <AuthScreen
          lockedAccount={auth.lockedAccount}
          onAuthenticated={handleAuthenticated}
          onToast={showToast}
        />
        <OfflineBanner />
        <Toast message={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  return (
    <>
      <AuthenticatedApp
        key={auth.account.id}
        account={auth.account}
        initialPage={auth.resumePage}
        onAccountUpdated={handleAccountUpdated}
        onLock={handleLock}
        onLogout={handleLogout}
        onDeleteAccount={handleDeleteAccount}
        showToast={showToast}
      />
      <OfflineBanner />
      <Toast message={toast} onClose={() => setToast(null)} />
    </>
  );
}

interface AuthenticatedAppProps {
  account: AccountRecord;
  initialPage: RoutePage;
  onAccountUpdated: (updated: AccountRecord) => void;
  onLock: (account: AccountRecord, currentPage: RoutePage) => void;
  onLogout: () => void;
  onDeleteAccount: (accountId: string, isDemo?: boolean) => void;
  showToast: (msg: string) => void;
}

function AuthenticatedApp({
  account,
  initialPage,
  onAccountUpdated,
  onLock,
  onLogout,
  onDeleteAccount,
  showToast,
}: AuthenticatedAppProps) {
  const [state, setState] = useState<AppState>(() => loadActiveAccountAppState(account));
  const [page, setPage] = useState<RoutePage>(initialPage);
  const [timeNavOpts, setTimeNavOpts] = useState<{ modeId?: string; tab?: 'modes' | 'sleep' | 'alloc' }>({});
  const [now, setNow] = useState<number>(() => Date.now());
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const lastActivityRef = useRef<number>(Date.now());
  const lastTouchWriteRef = useRef<number>(0);
  const pageRef = useRef<RoutePage>(page);
  pageRef.current = page;

  // Persist isolated state for this account on change
  useEffect(() => {
    const res = saveAccountState(account.id, state);
    if (!res.ok && res.error) {
      showToast(res.error);
    }
  }, [account.id, state, showToast]);

  // Apply theme & accent on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', state.settings.theme === 'dark');
    root.setAttribute('data-accent', state.settings.accent);
  }, [state.settings.theme, state.settings.accent]);

  // Sync login wallpaper & avatar preview metadata to registry
  useEffect(() => {
    const nextPreset = state.settings.wallpaperPreset;
    const nextHasWall = Boolean(state.settings.hasCustomWallpaper);
    const nextHasAvatar = Boolean(state.profile.hasAvatar);
    if (
      account.wallpaperPreset !== nextPreset ||
      account.hasCustomWallpaper !== nextHasWall ||
      account.hasAvatar !== nextHasAvatar
    ) {
      const updated = updateAccountMeta(account.id, {
        wallpaperPreset: nextPreset,
        hasCustomWallpaper: nextHasWall,
        hasAvatar: nextHasAvatar,
      });
      if (updated) onAccountUpdated(updated);
    }
  }, [
    account.id,
    account.wallpaperPreset,
    account.hasCustomWallpaper,
    account.hasAvatar,
    state.settings.wallpaperPreset,
    state.settings.hasCustomWallpaper,
    state.profile.hasAvatar,
    onAccountUpdated,
  ]);

  // Load wallpaper and avatar from namespaced IndexedDB on mount
  useEffect(() => {
    let active = true;
    setMediaNamespace(account.id);
    if (state.settings.hasCustomWallpaper) {
      getMedia('custom_wallpaper').then((url) => {
        if (active && url) setCustomWallpaperUrl(url);
      });
    }
    if (state.profile.hasAvatar) {
      getMedia('profile_avatar').then((url) => {
        if (active && url) setAvatarUrl(url);
      });
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.id]);

  // Real-time tick (purely drives UI refresh; durations always derive from timestamps)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Auto-lock inactivity monitor
  useEffect(() => {
    const mins = account.autoLockMinutes;
    const markActivity = () => {
      const ts = Date.now();
      lastActivityRef.current = ts;
      if (ts - lastTouchWriteRef.current > 15_000) {
        lastTouchWriteRef.current = ts;
        touchActiveSession();
      }
    };
    window.addEventListener('pointerdown', markActivity, { passive: true });
    window.addEventListener('keydown', markActivity, { passive: true });
    window.addEventListener('touchstart', markActivity, { passive: true });
    let timer: ReturnType<typeof setInterval> | undefined;
    if (mins > 0) {
      timer = setInterval(() => {
        if (Date.now() - lastActivityRef.current >= mins * 60_000) {
          onLock(account, pageRef.current);
        }
      }, 10_000);
    }
    return () => {
      window.removeEventListener('pointerdown', markActivity);
      window.removeEventListener('keydown', markActivity);
      window.removeEventListener('touchstart', markActivity);
      if (timer) clearInterval(timer);
    };
  }, [account, onLock]);

  const navigate = useCallback(
    (next: RoutePage, opts?: { modeId?: string; timeTab?: 'modes' | 'sleep' | 'alloc' }) => {
      if (next === 'time') {
        setTimeNavOpts({ modeId: opts?.modeId, tab: opts?.timeTab || 'modes' });
      }
      setPage(next);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    []
  );

  // Determine which primary nav tab is highlighted
  const activePrimary: RoutePage = (() => {
    if (['home', 'time', 'journal', 'reports', 'more'].includes(page)) return page;
    return 'more';
  })();

  // ===== Sleep & Activity Actions =====
  const finalizeActiveSession = (prev: AppState): AppState => {
    if (!prev.activeSession) return prev;
    const endMs = Date.now();
    const pausedMs =
      prev.activeSession.totalPausedMs +
      (prev.activeSession.pausedAt ? Math.max(0, endMs - prev.activeSession.pausedAt) : 0);
    const finished: ActivitySession = {
      id: uid('sess'),
      modeId: prev.activeSession.modeId,
      modeName: prev.activeSession.modeName,
      skillId: prev.activeSession.skillId,
      projectId: prev.activeSession.projectId,
      start: prev.activeSession.start,
      end: endMs,
      pausedMs,
      note: prev.activeSession.note,
    };
    return {
      ...prev,
      sessions: [...prev.sessions, finished],
      activeSession: null,
    };
  };

  const handleToggleSleep = () => {
    setState((prev) => {
      const ts = Date.now();
      if (prev.sleepState.active) {
        const finishedSleep: ActivitySession = {
          id: uid('sleep'),
          modeId: 'sleep',
          modeName: 'Sleep',
          start: prev.sleepState.active.start,
          end: ts,
          pausedMs: 0,
          note: prev.sleepState.active.note || 'Sesi tidur otomatis',
        };
        showToast('Sleep Mode selesai. Selamat beraktivitas!');
        return {
          ...prev,
          sessions: [...prev.sessions, finishedSleep],
          sleepState: { ...prev.sleepState, active: null },
        };
      }
      const cleared = finalizeActiveSession(prev);
      showToast('Sleep Mode dimulai. Timestamp tidur tersimpan.');
      return {
        ...cleared,
        sleepState: { ...cleared.sleepState, active: { start: ts, note: '' } },
      };
    });
  };

  const handleStartMode = (modeId: string, note: string, skillId?: string, targetMinutes?: number) => {
    setState((prev) => {
      if (prev.sleepState.active) {
        showToast('Akhiri Sleep Mode terlebih dahulu.');
        return prev;
      }
      const cleared = finalizeActiveSession(prev);
      const alloc = cleared.allocations.find((a) => a.id === modeId);
      const modeName = alloc?.name || modeId;
      return {
        ...cleared,
        activeSession: {
          modeId,
          modeName,
          skillId,
          start: Date.now(),
          pausedAt: null,
          totalPausedMs: 0,
          targetMinutes: targetMinutes || (alloc?.hours || 1) * 60,
          note,
        },
      };
    });
    showToast('Sesi aktivitas dimulai.');
  };

  const handleTogglePauseActive = () => {
    setState((prev) => {
      if (!prev.activeSession) return prev;
      const ts = Date.now();
      if (prev.activeSession.pausedAt) {
        const extraPaused = Math.max(0, ts - prev.activeSession.pausedAt);
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            pausedAt: null,
            totalPausedMs: prev.activeSession.totalPausedMs + extraPaused,
          },
        };
      }
      return {
        ...prev,
        activeSession: { ...prev.activeSession, pausedAt: ts },
      };
    });
  };

  const handleFinishActive = () => {
    setState((prev) => {
      if (!prev.activeSession) return prev;
      const ms = activeElapsedMs(prev.activeSession, Date.now());
      if (ms < 1000) {
        showToast('Sesi dibatalkan (durasi terlalu singkat).');
        return { ...prev, activeSession: null };
      }
      showToast('Sesi selesai & disimpan ke riwayat.');
      return finalizeActiveSession(prev);
    });
  };

  // ===== Task Handlers =====
  const handleToggleTask = (id: string) => {
    const today = todayISO();
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== id) return t;
        const nextDone = !t.done;
        let nextHistory = t.completionHistory;
        if (nextDone) {
          if (!nextHistory.some((h) => h.date === today)) {
            nextHistory = [...nextHistory, { date: today, completedAt: Date.now() }];
          }
        } else {
          nextHistory = nextHistory.filter((h) => h.date !== today);
        }
        return {
          ...t,
          done: nextDone,
          completedAt: nextDone ? Date.now() : undefined,
          archived: nextDone && t.type === 'Temporary' ? true : t.archived,
          completionHistory: nextHistory,
        };
      }),
    }));
  };

  const handleToggleSubtask = (taskId: string, subId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id !== taskId
          ? t
          : {
              ...t,
              subtasks: t.subtasks.map((st) => (st.id === subId ? { ...st, done: !st.done } : st)),
            }
      ),
    }));
  };

  // ===== Money & Piggy Transfer (Strictly internal transfer — no double-counting) =====
  const handlePiggyTransfer = (
    piggyId: string,
    direction: 'to_piggy' | 'from_piggy',
    amount: number,
    note: string
  ) => {
    const today = todayISO();
    setState((prev) => {
      const target = prev.piggyBanks.find((p) => p.id === piggyId);
      if (!target) return prev;
      const delta = direction === 'to_piggy' ? amount : -amount;
      const nextPiggy: PiggyBank = {
        ...target,
        currentAmount: Math.max(0, target.currentAmount + delta),
        history: [
          {
            id: uid('ph'),
            type: direction === 'to_piggy' ? 'deposit' : 'withdraw',
            amount,
            date: today,
            note: note || (direction === 'to_piggy' ? 'Setoran dari saldo utama' : 'Penarikan ke saldo utama'),
          },
          ...target.history,
        ],
      };
      const transferTx: MoneyTransaction = {
        id: uid('tx_trf'),
        type: 'transfer',
        title:
          direction === 'to_piggy'
            ? `Transfer ke ${target.name}`
            : `Tarik dari ${target.name}`,
        amount,
        category: 'Transfer Celengan',
        date: today,
        note: note || 'Transfer internal (tidak dihitung sebagai pengeluaran)',
        recurring: 'none',
        piggyBankId: target.id,
        transferDirection: direction,
        createdAt: Date.now(),
      };
      return {
        ...prev,
        piggyBanks: prev.piggyBanks.map((p) => (p.id === piggyId ? nextPiggy : p)),
        transactions: [transferTx, ...prev.transactions],
      };
    });
    showToast(direction === 'to_piggy' ? 'Setoran celengan berhasil dicatat.' : 'Penarikan celengan berhasil dicatat.');
  };

  const renderPage = () => {
    switch (page) {
      case 'home':
        return (
          <HomePage
            state={state}
            now={now}
            customWallpaperUrl={customWallpaperUrl}
            avatarUrl={avatarUrl}
            onNavigate={navigate}
            onToggleSleep={handleToggleSleep}
            onFinishActive={handleFinishActive}
            onTogglePauseActive={handleTogglePauseActive}
            onToggleTask={handleToggleTask}
          />
        );
      case 'time':
        return (
          <TimePage
            key={`${timeNavOpts.tab || 'modes'}-${timeNavOpts.modeId || 'default'}`}
            state={state}
            now={now}
            initialTab={timeNavOpts.tab}
            initialModeId={timeNavOpts.modeId}
            onStartMode={handleStartMode}
            onTogglePauseActive={handleTogglePauseActive}
            onUpdateActiveNote={(note) =>
              setState((prev) =>
                prev.activeSession ? { ...prev, activeSession: { ...prev.activeSession, note } } : prev
              )
            }
            onFinishActive={handleFinishActive}
            onToggleSleep={handleToggleSleep}
            onAddManualSleep={(start, end, quality, note) => {
              setState((prev) => ({
                ...prev,
                sessions: [
                  ...prev.sessions,
                  { id: uid('sleep_m'), modeId: 'sleep', modeName: 'Sleep', start, end, pausedMs: 0, sleepQuality: quality, note },
                ],
              }));
              showToast('Catatan tidur manual disimpan.');
            }}
            onUpdateSession={(sess) =>
              setState((prev) => ({
                ...prev,
                sessions: prev.sessions.map((s) => (s.id === sess.id ? sess : s)),
              }))
            }
            onDeleteSession={(id) => {
              setState((prev) => ({ ...prev, sessions: prev.sessions.filter((s) => s.id !== id) }));
              showToast('Sesi dihapus.');
            }}
            onSetSleepTarget={(hours) =>
              setState((prev) => ({ ...prev, sleepState: { ...prev.sleepState, targetHours: hours } }))
            }
            onSetCycleStartHour={(hour) =>
              setState((prev) => ({ ...prev, settings: { ...prev.settings, cycleStartHour: hour } }))
            }
            onUpdateAllocations={(allocs: AllocationCategory[]) =>
              setState((prev) => ({ ...prev, allocations: allocs }))
            }
            onSavePreset={(preset: AllocationPreset) => {
              setState((prev) => ({ ...prev, presets: [...prev.presets, preset] }));
              showToast('Preset disimpan.');
            }}
            onDeletePreset={(id) => {
              setState((prev) => ({ ...prev, presets: prev.presets.filter((p) => p.id !== id) }));
              showToast('Preset dihapus.');
            }}
            onToggleTask={handleToggleTask}
            onQuickAddTask={(title, modeId, type) => {
              setState((prev) => ({
                ...prev,
                tasks: [
                  {
                    id: uid('task'),
                    title,
                    type,
                    modeId,
                    priority: 'Medium',
                    deadline: '',
                    reminderTime: '',
                    description: '',
                    subtasks: [],
                    done: false,
                    archived: false,
                    lastRolloverStamp: todayISO(),
                    completionHistory: [],
                    createdAt: Date.now(),
                  },
                  ...prev.tasks,
                ],
              }));
              showToast('Tugas ditambahkan ke mode.');
            }}
            onToast={showToast}
          />
        );
      case 'tasks':
        return (
          <TasksPage
            state={state}
            onBack={() => navigate('more')}
            onAddTask={(t: TaskItem) => setState((prev) => ({ ...prev, tasks: [t, ...prev.tasks] }))}
            onUpdateTask={(t: TaskItem) =>
              setState((prev) => ({ ...prev, tasks: prev.tasks.map((x) => (x.id === t.id ? t : x)) }))
            }
            onDeleteTask={(id) => setState((prev) => ({ ...prev, tasks: prev.tasks.filter((x) => x.id !== id) }))}
            onToggleTask={handleToggleTask}
            onToggleSubtask={handleToggleSubtask}
            onToast={showToast}
          />
        );
      case 'journal':
        return (
          <JournalPage
            state={state}
            onAddNote={(n: JournalNote) => setState((prev) => ({ ...prev, notes: [n, ...prev.notes] }))}
            onUpdateNote={(n: JournalNote) =>
              setState((prev) => ({ ...prev, notes: prev.notes.map((x) => (x.id === n.id ? n : x)) }))
            }
            onDeleteNote={(id) => setState((prev) => ({ ...prev, notes: prev.notes.filter((x) => x.id !== id) }))}
            onSaveDraft={(d: JournalDraft | null) => setState((prev) => ({ ...prev, journalDraft: d }))}
            onToast={showToast}
          />
        );
      case 'jars':
        return (
          <JarsPage
            state={state}
            onBack={() => navigate('more')}
            onAddJar={(j: MemoryJar) => setState((prev) => ({ ...prev, jars: [...prev.jars, j] }))}
            onUpdateJar={(j: MemoryJar) =>
              setState((prev) => ({ ...prev, jars: prev.jars.map((x) => (x.id === j.id ? j : x)) }))
            }
            onDeleteJar={(id) => setState((prev) => ({ ...prev, jars: prev.jars.filter((x) => x.id !== id) }))}
            onToast={showToast}
          />
        );
      case 'skills':
        return (
          <SkillsPage
            state={state}
            onBack={() => navigate('more')}
            onAddSkill={(sk: SkillItem) => setState((prev) => ({ ...prev, skills: [...prev.skills, sk] }))}
            onUpdateSkill={(sk: SkillItem) =>
              setState((prev) => ({ ...prev, skills: prev.skills.map((x) => (x.id === sk.id ? sk : x)) }))
            }
            onDeleteSkill={(id) => setState((prev) => ({ ...prev, skills: prev.skills.filter((x) => x.id !== id) }))}
            onStartLearning={(sk) => {
              handleStartMode('skill', `Belajar ${sk.name}`, sk.id, sk.dailyTargetMinutes);
              navigate('time', { modeId: 'skill', timeTab: 'modes' });
            }}
            onToast={showToast}
          />
        );
      case 'money':
        return (
          <MoneyPage
            state={state}
            onBack={() => navigate('more')}
            onAddTransaction={(tx) => setState((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }))}
            onUpdateTransaction={(tx) =>
              setState((prev) => ({ ...prev, transactions: prev.transactions.map((x) => (x.id === tx.id ? tx : x)) }))
            }
            onDeleteTransaction={(id) =>
              setState((prev) => ({ ...prev, transactions: prev.transactions.filter((x) => x.id !== id) }))
            }
            onSetBudget={(category, limit) =>
              setState((prev) => {
                const exists = prev.budgets.some((b) => b.category === category);
                return {
                  ...prev,
                  budgets: exists
                    ? prev.budgets.map((b) => (b.category === category ? { category, limit } : b))
                    : [...prev.budgets, { category, limit }],
                };
              })
            }
            onAddPiggy={(pg) => setState((prev) => ({ ...prev, piggyBanks: [...prev.piggyBanks, pg] }))}
            onUpdatePiggy={(pg) =>
              setState((prev) => ({ ...prev, piggyBanks: prev.piggyBanks.map((x) => (x.id === pg.id ? pg : x)) }))
            }
            onDeletePiggy={(id) =>
              setState((prev) => ({ ...prev, piggyBanks: prev.piggyBanks.filter((x) => x.id !== id) }))
            }
            onPiggyTransfer={handlePiggyTransfer}
            onToast={showToast}
          />
        );
      case 'habits':
        return (
          <HabitsPage
            state={state}
            onBack={() => navigate('more')}
            onAddHabit={(h: HabitItem) => setState((prev) => ({ ...prev, habits: [...prev.habits, h] }))}
            onToggleHabitDay={(id, date) =>
              setState((prev) => ({
                ...prev,
                habits: prev.habits.map((h) =>
                  h.id !== id
                    ? h
                    : {
                        ...h,
                        completedDates: h.completedDates.includes(date)
                          ? h.completedDates.filter((d) => d !== date)
                          : [...h.completedDates, date],
                      }
                ),
              }))
            }
            onDeleteHabit={(id) => setState((prev) => ({ ...prev, habits: prev.habits.filter((x) => x.id !== id) }))}
            onToast={showToast}
          />
        );
      case 'goals':
        return (
          <GoalsPage
            state={state}
            onBack={() => navigate('more')}
            onAddGoal={(g: GoalItem) => setState((prev) => ({ ...prev, goals: [...prev.goals, g] }))}
            onUpdateGoal={(g: GoalItem) =>
              setState((prev) => ({ ...prev, goals: prev.goals.map((x) => (x.id === g.id ? g : x)) }))
            }
            onDeleteGoal={(id) => setState((prev) => ({ ...prev, goals: prev.goals.filter((x) => x.id !== id) }))}
            onToast={showToast}
          />
        );
      case 'projects':
        return (
          <ProjectsPage
            state={state}
            onBack={() => navigate('more')}
            onAddProject={(p: ProjectItem) => setState((prev) => ({ ...prev, projects: [...prev.projects, p] }))}
            onUpdateProject={(p: ProjectItem) =>
              setState((prev) => ({ ...prev, projects: prev.projects.map((x) => (x.id === p.id ? p : x)) }))
            }
            onDeleteProject={(id) => setState((prev) => ({ ...prev, projects: prev.projects.filter((x) => x.id !== id) }))}
            onToast={showToast}
          />
        );
      case 'mood':
        return (
          <MoodPage
            state={state}
            onBack={() => navigate('more')}
            onAddMood={(m: MoodEntry) => setState((prev) => ({ ...prev, moods: [m, ...prev.moods] }))}
            onDeleteMood={(id) => setState((prev) => ({ ...prev, moods: prev.moods.filter((x) => x.id !== id) }))}
            onToast={showToast}
          />
        );
      case 'calendar':
        return <CalendarPage state={state} onBack={() => navigate('more')} />;
      case 'timeline':
        return <TimelinePage state={state} onBack={() => navigate('more')} />;
      case 'reports':
        return <ReportsPage state={state} onToast={showToast} />;
      case 'profile':
        return (
          <ProfilePage
            state={state}
            avatarUrl={avatarUrl}
            onBack={() => navigate('more')}
            onSaveProfile={(profile: UserProfile) => {
              setState((prev) => ({ ...prev, profile }));
              const updated = updateAccountMeta(account.id, {
                fullName: profile.fullName || account.fullName,
                nickname: profile.nickname || account.nickname,
                birthDate: profile.birthDate || account.birthDate,
                hasAvatar: Boolean(profile.hasAvatar),
              });
              if (updated) onAccountUpdated(updated);
            }}
            onAvatarChange={setAvatarUrl}
            onOpenAccountSettings={() => navigate('account')}
            onToast={showToast}
          />
        );
      case 'account':
        return (
          <AccountSettingsPage
            account={account}
            onBack={() => navigate('more')}
            onAccountUpdated={onAccountUpdated}
            onLogout={onLogout}
            onDeleteAccount={() => onDeleteAccount(account.id, account.isDemo)}
            onOpenProfile={() => navigate('profile')}
            onOpenWallpaper={() => navigate('wallpaper')}
            onOpenSettings={() => navigate('settings')}
            onToast={showToast}
          />
        );
      case 'wallpaper':
        return (
          <WallpaperPage
            state={state}
            customWallpaperUrl={customWallpaperUrl}
            onBack={() => navigate('more')}
            onUpdateSettings={(partial: Partial<AppSettings>) =>
              setState((prev) => ({ ...prev, settings: { ...prev.settings, ...partial } }))
            }
            onWallpaperChange={setCustomWallpaperUrl}
            onToast={showToast}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            state={state}
            onBack={() => navigate('more')}
            onUpdateSettings={(partial: Partial<AppSettings>) =>
              setState((prev) => ({ ...prev, settings: { ...prev.settings, ...partial } }))
            }
            onImportState={async (nextState, media) => {
              if (media) {
                for (const [k, v] of Object.entries(media)) {
                  await saveMedia(k, v);
                }
                setCustomWallpaperUrl(media['custom_wallpaper'] || null);
                setAvatarUrl(media['profile_avatar'] || null);
              }
              setState(nextState);
            }}
            onStripDemo={() => {
              setState((prev) => stripAllDemoData(prev));
              showToast('Seluruh data demo dihapus tanpa mengganggu data pribadimu.');
            }}
            onMigrateV1={() => {
              const res = migrateLegacyV1IntoState(state);
              if (res) {
                setState(res.state);
                showToast(`Migrasi berhasil: ${res.count} data dari v1.0.0 diimpor.`);
              } else {
                showToast('Gagal membaca data v1.0.0.');
              }
            }}
            onResetAll={async () => {
              await clearAllMedia();
              setCustomWallpaperUrl(null);
              setAvatarUrl(null);
              setState(createSeedState(false));
              showToast('Seluruh data akun ini telah direset.');
            }}
            onToast={showToast}
          />
        );
      case 'more':
      default:
        return <MorePage state={state} onNavigate={navigate} />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#f2f5f7] dark:bg-[#0d151b] text-[#14232c] dark:text-[#e8eef2]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-[#14232c]/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#101a22] px-4 py-6 sticky top-0 h-screen no-print">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="text-left px-3 mb-8"
        >
          <span className="font-display text-xl font-extrabold tracking-tight text-[#14232c] dark:text-[#e8eef2]">
            myLiFEOS
          </span>
        </button>

        <nav className="flex-1 space-y-1">
          {PRIMARY_NAV.map((item) => {
            const active = activePrimary === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[#526673] dark:text-[#9fb2be] hover:bg-[#f2f5f7] dark:hover:bg-[#182631]'
                }`}
              >
                <item.icon className="w-5 h-5 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[#14232c]/[0.07] dark:border-white/[0.08] space-y-2">
          <PWAInstallButton compact className="w-full" />
          <button
            type="button"
            onClick={() => navigate('account')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#526673] dark:text-[#9fb2be] hover:bg-[#f2f5f7] dark:hover:bg-[#182631] transition-colors"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="truncate">@{account.username}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, theme: prev.settings.theme === 'dark' ? 'light' : 'dark' },
              }))
            }
            className="w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#526673] dark:text-[#9fb2be] hover:bg-[#f2f5f7] dark:hover:bg-[#182631] transition-colors"
          >
            {state.settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {state.settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#9b2c2c] dark:text-[#fca5a5] hover:bg-[#fae8e8] dark:hover:bg-[#3a1f22] transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 lg:pb-12">
        {renderPage()}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#101a22]/95 backdrop-blur-md border-t border-[#14232c]/[0.08] dark:border-white/[0.09] pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          {PRIMARY_NAV.map((item) => {
            const active = activePrimary === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                  active ? 'text-[var(--accent)]' : 'text-[#6c808c] dark:text-[#7e96a5]'
                }`}
              >
                <item.icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

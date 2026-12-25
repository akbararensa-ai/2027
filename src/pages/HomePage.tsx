import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Moon,
  Pause,
  Play,
  Plus,
  Sparkles,
  Sun,
  Wallet,
} from 'lucide-react';
import { AllocationDonut, AllocationTimelineBar } from '../components/AllocationVisuals';
import { CategoryIcon } from '../components/Icon';
import { Button, Card, DemoLabel, ProgressBar } from '../components/UI';
import { WALLPAPER_PRESETS } from '../data/defaults';
import type { AppState, RoutePage } from '../types';
import {
  activeElapsedMs,
  formatClock,
  formatCurrency,
  formatDateID,
  formatDurationShort,
  getCycleWindow,
  MS_DAY,
  sessionOverlapNetMs,
  todayISO,
} from '../utils/time';

interface HomePageProps {
  state: AppState;
  now: number;
  customWallpaperUrl: string | null;
  avatarUrl: string | null;
  onNavigate: (page: RoutePage, opts?: { modeId?: string; timeTab?: 'modes' | 'sleep' | 'alloc' }) => void;
  onToggleSleep: () => void;
  onFinishActive: () => void;
  onTogglePauseActive: () => void;
  onToggleTask: (id: string) => void;
}

export function HomePage({
  state,
  now,
  customWallpaperUrl,
  avatarUrl,
  onNavigate,
  onToggleSleep,
  onFinishActive,
  onTogglePauseActive,
  onToggleTask,
}: HomePageProps) {
  const cycle = getCycleWindow(state.settings.cycleStartHour, now);
  const today = todayISO();

  // Compute actual logged ms in current cycle window (excluding unlogged time!)
  const actualByModeMs: Record<string, number> = {};
  let totalLoggedMs = 0;
  for (const s of state.sessions) {
    const ms = sessionOverlapNetMs(s, cycle.start, cycle.end);
    if (ms > 0) {
      actualByModeMs[s.modeId] = (actualByModeMs[s.modeId] || 0) + ms;
      totalLoggedMs += ms;
    }
  }
  if (state.activeSession) {
    const ms = activeElapsedMs(state.activeSession, now);
    actualByModeMs[state.activeSession.modeId] = (actualByModeMs[state.activeSession.modeId] || 0) + ms;
    totalLoggedMs += ms;
  }
  if (state.sleepState.active) {
    const ms = Math.max(0, Math.min(now, cycle.end) - Math.max(state.sleepState.active.start, cycle.start));
    actualByModeMs['sleep'] = (actualByModeMs['sleep'] || 0) + ms;
    totalLoggedMs += ms;
  }

  const remainingCycleMs = Math.max(0, cycle.end - now);
  const activeElapsed = state.sleepState.active
    ? Math.max(0, now - state.sleepState.active.start)
    : activeElapsedMs(state.activeSession, now);

  // Tasks due today or recurring
  const todayTasks = state.tasks.filter((t) => !t.archived).slice(0, 5);
  const completedTodayCount = state.tasks.filter(
    (t) => t.done || t.completionHistory.some((h) => h.date === today)
  ).length;

  // Finance balance (strictly income - expense; internal transfers excluded from P&L)
  const netBalance = state.transactions.reduce((sum, tx) => {
    if (tx.type === 'income') return sum + tx.amount;
    if (tx.type === 'expense') return sum - tx.amount;
    return sum;
  }, 0);
  const totalPiggy = state.piggyBanks.reduce((sum, p) => sum + p.currentAmount, 0);
  const mainWalletBalance =
    netBalance -
    state.transactions.reduce((sum, tx) => {
      if (tx.type !== 'transfer') return sum;
      return tx.transferDirection === 'to_piggy' ? sum + tx.amount : sum - tx.amount;
    }, 0);

  // Latest journal note
  const latestNote = [...state.notes]
    .filter((n) => !n.archived)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];

  // Skill totals
  const skillTodayMs = actualByModeMs['skill'] || 0;
  const skillTargetMs = (state.allocations.find((a) => a.id === 'skill')?.hours || 1) * 3600000;

  // Wallpaper background
  const preset = WALLPAPER_PRESETS.find((p) => p.id === state.settings.wallpaperPreset) || WALLPAPER_PRESETS[0];
  const overlayAlpha = Math.min(0.85, Math.max(0.2, state.settings.wallpaperOverlay));
  const bgPos = state.settings.wallpaperPosition || 'center';
  const displayName = state.profile.nickname || state.profile.fullName || 'Teman';

  const heroStyle: React.CSSProperties = customWallpaperUrl
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(13,21,27,${overlayAlpha * 0.6}) 0%, rgba(13,21,27,${Math.min(0.92, overlayAlpha + 0.28)}) 100%), url("${customWallpaperUrl}")`,
        backgroundSize: 'cover',
        backgroundPosition: bgPos,
      }
    : {
        backgroundImage: `linear-gradient(180deg, rgba(10,18,24,${overlayAlpha * 0.35}) 0%, rgba(10,18,24,${Math.min(0.85, overlayAlpha + 0.12)}) 100%), ${preset.background}`,
      };

  const greeting = (() => {
    const h = new Date(now).getHours();
    if (h < 11) return 'Selamat pagi';
    if (h < 15) return 'Selamat siang';
    if (h < 19) return 'Selamat sore';
    return 'Selamat malam';
  })();

  const sortedModes = [...state.allocations].sort((a, b) => a.order - b.order).filter((a) => !a.isSleep);

  return (
    <div className="space-y-6">
      {/* Compact Profile Header */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="flex items-center gap-3 text-left min-w-0 group"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="Foto profil"
              className="w-11 h-11 rounded-full object-cover border border-[#14232c]/10 dark:border-white/15 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-[var(--accent)] text-white flex items-center justify-center font-display font-bold text-base shrink-0">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs text-[#526673] dark:text-[#9fb2be]">{greeting}</p>
            <h1 className="font-display text-lg font-bold text-[#14232c] dark:text-[#e8eef2] truncate group-hover:text-[var(--accent)] transition-colors">
              {displayName}
            </h1>
          </div>
        </button>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('wallpaper')}
            className="text-xs font-medium px-3 py-2 min-h-[40px] rounded-xl bg-white dark:bg-[#142029] border border-[#14232c]/[0.08] dark:border-white/[0.08] text-[#3c505c] dark:text-[#b2c4cf] hover:border-[var(--accent)]/40 transition-colors whitespace-nowrap"
          >
            Wallpaper
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="text-xs font-medium px-3 py-2 min-h-[40px] rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            Laporan
          </button>
        </div>
      </div>

      {/* Hero Life Clock */}
      <section
        style={heroStyle}
        className="rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden min-h-[260px] flex flex-col justify-between shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
          <span>
            Life Clock · Siklus 24 jam · Mulai {String(state.settings.cycleStartHour).padStart(2, '0')}:00
          </span>
          <span className="tabular-nums">
            {new Date(now).toLocaleDateString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        </div>

        <div className="my-6">
          <div className="font-display text-[clamp(2.5rem,9vw,4.5rem)] font-bold leading-none tracking-tight tabular-nums">
            {formatClock(remainingCycleMs)}
          </div>
          <p className="text-sm text-white/85 mt-2">
            Sisa waktu siklus harian · Tercatat {formatDurationShort(totalLoggedMs)} · Belum tercatat{' '}
            {formatDurationShort(Math.max(0, Math.min(now, cycle.end) - cycle.start - totalLoggedMs))}
          </p>
          <div className="mt-4 max-w-md h-1.5 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-white/90 transition-all duration-500"
              style={{ width: `${Math.min(100, ((MS_DAY - remainingCycleMs) / MS_DAY) * 100)}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onToggleSleep}
            className={`inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
              state.sleepState.active
                ? 'bg-white text-[#14232c] hover:bg-white/90'
                : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
            }`}
          >
            {state.sleepState.active ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {state.sleepState.active ? 'Wake Up' : 'Start Sleep'}
          </button>

          {!state.sleepState.active && (
            <button
              type="button"
              onClick={() => onNavigate('time', { timeTab: 'modes' })}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white border border-white/20 transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              {state.activeSession ? 'Kelola Sesi' : 'Mulai Aktivitas'}
            </button>
          )}
        </div>
      </section>

      {/* Active Session Banner (only when Sleep or Activity is actually running) */}
      {(state.sleepState.active || state.activeSession) && (
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[var(--accent)]/35">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              {state.sleepState.active ? <Moon className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                {state.sleepState.active
                  ? 'Sleep Mode aktif'
                  : state.activeSession?.pausedAt
                    ? 'Aktivitas dijeda'
                    : 'Aktivitas sedang berlangsung'}
              </p>
              <p className="font-display font-bold text-[#14232c] dark:text-[#e8eef2] truncate">
                {state.sleepState.active ? 'Tidur' : state.activeSession?.modeName}
                {state.activeSession?.note ? ` · ${state.activeSession.note}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-display text-2xl font-bold tabular-nums text-[var(--accent)]">
              {formatClock(activeElapsed)}
            </span>
            {state.sleepState.active ? (
              <Button size="sm" onClick={onToggleSleep}>
                Wake Up
              </Button>
            ) : (
              <>
                <Button size="sm" variant="secondary" onClick={onTogglePauseActive}>
                  {state.activeSession?.pausedAt ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  {state.activeSession?.pausedAt ? 'Lanjut' : 'Jeda'}
                </Button>
                <Button size="sm" onClick={onFinishActive}>
                  Selesai
                </Button>
              </>
            )}
          </div>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Tambah Tugas', sub: 'Task Center', icon: CheckCircle2, onClick: () => onNavigate('tasks') },
          { label: 'Tulis Jurnal', sub: 'Digital Notebook', icon: BookOpen, onClick: () => onNavigate('journal') },
          { label: 'Catat Uang', sub: 'Money Manager', icon: Wallet, onClick: () => onNavigate('money') },
          { label: 'Memory Jar', sub: 'Simpan kenangan', icon: Sparkles, onClick: () => onNavigate('jars') },
        ].map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            className="text-left p-4 rounded-2xl bg-white dark:bg-[#142029] border border-[#14232c]/[0.07] dark:border-white/[0.08] hover:border-[var(--accent)]/40 transition-all active:scale-[0.99] min-h-[76px]"
          >
            <action.icon className="w-5 h-5 text-[var(--accent)] mb-2" />
            <p className="font-display text-sm font-semibold text-[#14232c] dark:text-[#e8eef2]">
              {action.label}
            </p>
            <p className="text-xs text-[#6c808c] mt-0.5">{action.sub}</p>
          </button>
        ))}
      </div>

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left column: 24h Allocation & Activity Modes */}
        <div className="lg:col-span-7 space-y-5">
          <Card>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#14232c] dark:text-[#e8eef2]">
                  Alokasi 24 Jam
                </h2>
                <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                  Target dibanding waktu aktual yang tercatat hari ini
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('time', { timeTab: 'alloc' })}>
                Atur
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6">
              <AllocationDonut allocations={state.allocations} actualByModeMs={actualByModeMs} size={172} />
              <div className="flex-1 w-full space-y-2.5">
                {sortedModes.slice(0, 6).map((cat) => {
                  const targetMs = cat.hours * 3600000;
                  const actualMs = actualByModeMs[cat.id] || 0;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onNavigate('time', { modeId: cat.id, timeTab: 'modes' })}
                      className="w-full text-left group"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-[#14232c] dark:text-[#e8eef2] group-hover:text-[var(--accent)] flex items-center gap-1.5">
                          <CategoryIcon name={cat.icon} className="w-3.5 h-3.5 opacity-80" />
                          {cat.name}
                        </span>
                        <span className="tabular-nums text-[#526673] dark:text-[#9fb2be]">
                          {formatDurationShort(actualMs)} / {cat.hours}j
                        </span>
                      </div>
                      <ProgressBar value={actualMs} max={targetMs || 1} color={cat.color} height="h-1.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#14232c]/[0.06] dark:border-white/[0.07]">
              <AllocationTimelineBar allocations={state.allocations} />
            </div>
          </Card>

          {/* Today's Tasks */}
          <Card>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#14232c] dark:text-[#e8eef2]">
                  Tugas Hari Ini
                </h2>
                <p className="text-xs text-[#526673] dark:text-[#9fb2be] tabular-nums">
                  {completedTodayCount} selesai dari {state.tasks.filter((t) => !t.archived).length} aktif
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('tasks')}>
                Semua
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>

            {todayTasks.length === 0 ? (
              <div className="py-6 text-center text-sm text-[#526673] dark:text-[#9fb2be]">
                Belum ada tugas aktif.
                <div className="mt-3">
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('tasks')}>
                    <Plus className="w-4 h-4" />
                    Buat tugas
                  </Button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
                {todayTasks.map((task) => {
                  const modeName = state.allocations.find((a) => a.id === task.modeId)?.name || 'Umum';
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      className="w-full py-3 flex items-start gap-3 text-left min-h-[52px] hover:opacity-85 transition-opacity"
                    >
                      {task.done ? (
                        <CheckCircle2 className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#94a8b3] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium ${
                            task.done
                              ? 'line-through text-[#6c808c]'
                              : 'text-[#14232c] dark:text-[#e8eef2]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-[#6c808c] mt-0.5">
                          {task.type} · {modeName} · {task.priority}
                          {task.deadline ? ` · ${formatDateID(task.deadline)}` : ''}
                          {task.isDemo ? (
                            <>
                              {' '}
                              · <DemoLabel />
                            </>
                          ) : null}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Right column: Skill, Finance, Latest Journal */}
        <div className="lg:col-span-5 space-y-5">
          {/* Skill Summary */}
          <Card onClick={() => onNavigate('skills')}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-base font-bold text-[#14232c] dark:text-[#e8eef2]">
                Skill Development
              </h2>
              <span className="text-xs text-[var(--accent)] font-medium">Buka →</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 mb-2">
              <span className="font-display text-2xl font-bold tabular-nums text-[#14232c] dark:text-[#e8eef2]">
                {formatDurationShort(skillTodayMs)}
              </span>
              <span className="text-xs text-[#526673] dark:text-[#9fb2be] tabular-nums">
                Target {formatDurationShort(skillTargetMs)} hari ini
              </span>
            </div>
            <ProgressBar value={skillTodayMs} max={skillTargetMs || 3600000} />
            <p className="text-xs text-[#6c808c] mt-3">
              {state.skills.length} skill aktif
              {state.skills.length > 0
                ? ` · ${state.skills.slice(0, 3).map((s) => s.name).join(', ')}`
                : ''}
            </p>
          </Card>

          {/* Finance Summary */}
          <Card onClick={() => onNavigate('money')}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-base font-bold text-[#14232c] dark:text-[#e8eef2]">
                Keuangan & Celengan
              </h2>
              <span className="text-xs text-[var(--accent)] font-medium">Kelola →</span>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-[#526673] dark:text-[#9fb2be]">Saldo utama</p>
                <p className="font-display text-2xl font-bold tabular-nums text-[#14232c] dark:text-[#e8eef2]">
                  {formatCurrency(mainWalletBalance, state.settings.currencySymbol)}
                </p>
              </div>
              <div className="pt-3 border-t border-[#14232c]/[0.06] dark:border-white/[0.07] flex items-center justify-between text-sm">
                <span className="text-[#526673] dark:text-[#9fb2be]">
                  Total celengan ({state.piggyBanks.length})
                </span>
                <span className="font-semibold tabular-nums text-[#14232c] dark:text-[#e8eef2]">
                  {formatCurrency(totalPiggy, state.settings.currencySymbol)}
                </span>
              </div>
              <p className="text-xs text-[#6c808c]">
                Total kekayaan bersih:{' '}
                <span className="tabular-nums font-medium">
                  {formatCurrency(mainWalletBalance + totalPiggy, state.settings.currencySymbol)}
                </span>
              </p>
            </div>
          </Card>

          {/* Latest Journal */}
          <Card onClick={() => onNavigate('journal')}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="font-display text-base font-bold text-[#14232c] dark:text-[#e8eef2]">
                Jurnal Terbaru
              </h2>
              <span className="text-xs text-[var(--accent)] font-medium">Tulis →</span>
            </div>
            {latestNote ? (
              <div>
                <p className="text-xs text-[#6c808c]">
                  {formatDateID(latestNote.date)} · {latestNote.category}
                  {latestNote.isDemo ? (
                    <>
                      {' '}
                      · <DemoLabel />
                    </>
                  ) : null}
                </p>
                <h3 className="font-display font-semibold text-[#14232c] dark:text-[#e8eef2] mt-1">
                  {latestNote.title}
                </h3>
                <p className="text-sm text-[#526673] dark:text-[#9fb2be] mt-1 line-clamp-3 leading-relaxed">
                  {latestNote.body}
                </p>
              </div>
            ) : (
              <p className="text-sm text-[#526673] dark:text-[#9fb2be]">
                Belum ada catatan jurnal. Mulai tulis refleksi atau ide hari ini.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

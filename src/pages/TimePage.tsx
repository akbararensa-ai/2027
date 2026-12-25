import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Sun,
  Trash2,
} from 'lucide-react';
import { AllocationDonut, AllocationTimelineBar } from '../components/AllocationVisuals';
import { CategoryIcon } from '../components/Icon';
import {
  BackHeader,
  Button,
  Card,
  ConfirmDialog,
  DemoLabel,
  EmptyState,
  Field,
  Input,
  Modal,
  ProgressBar,
  Select,
  Textarea,
} from '../components/UI';
import { CATEGORY_COLORS, CATEGORY_ICONS, DEFAULT_ALLOCATIONS } from '../data/defaults';
import type { ActivitySession, AllocationCategory, AllocationPreset, AppState } from '../types';
import {
  activeElapsedMs,
  formatClock,
  formatDurationShort,
  getCycleWindow,
  MS_DAY,
  sessionNetMs,
  sessionOverlapNetMs,
  toLocalDateTimeInput,
  uid,
} from '../utils/time';

interface TimePageProps {
  state: AppState;
  now: number;
  initialTab?: 'modes' | 'sleep' | 'alloc';
  initialModeId?: string;
  onStartMode: (modeId: string, note: string, skillId?: string, targetMinutes?: number) => void;
  onTogglePauseActive: () => void;
  onUpdateActiveNote: (note: string) => void;
  onFinishActive: () => void;
  onToggleSleep: () => void;
  onAddManualSleep: (start: number, end: number, quality: number, note: string) => void;
  onUpdateSession: (session: ActivitySession) => void;
  onDeleteSession: (id: string) => void;
  onSetSleepTarget: (hours: number) => void;
  onSetCycleStartHour: (hour: number) => void;
  onUpdateAllocations: (allocs: AllocationCategory[]) => void;
  onSavePreset: (preset: AllocationPreset) => void;
  onDeletePreset: (id: string) => void;
  onToggleTask: (id: string) => void;
  onQuickAddTask: (title: string, modeId: string, type: 'Permanent' | 'Temporary') => void;
  onToast: (msg: string) => void;
}

export function TimePage({
  state,
  now,
  initialTab = 'modes',
  initialModeId,
  onStartMode,
  onTogglePauseActive,
  onUpdateActiveNote,
  onFinishActive,
  onToggleSleep,
  onAddManualSleep,
  onUpdateSession,
  onDeleteSession,
  onSetSleepTarget,
  onSetCycleStartHour,
  onUpdateAllocations,
  onSavePreset,
  onDeletePreset,
  onToggleTask,
  onQuickAddTask,
  onToast,
}: TimePageProps) {
  const [tab, setTab] = useState<'modes' | 'sleep' | 'alloc'>(initialTab);
  const nonSleepModes = useMemo(
    () => [...state.allocations].sort((a, b) => a.order - b.order).filter((a) => !a.isSleep),
    [state.allocations]
  );
  const [selectedModeId, setSelectedModeId] = useState<string>(
    initialModeId && nonSleepModes.some((m) => m.id === initialModeId)
      ? initialModeId
      : nonSleepModes[0]?.id || 'skill'
  );
  const [preNote, setPreNote] = useState('');
  const [selectedSkillId, setSelectedSkillId] = useState<string>(state.skills[0]?.id || '');
  const [timerDisplayMode, setTimerDisplayMode] = useState<'stopwatch' | 'countdown'>('stopwatch');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskType, setQuickTaskType] = useState<'Permanent' | 'Temporary'>('Temporary');

  // Switch mode confirmation guard
  const [pendingSwitchMode, setPendingSwitchMode] = useState<{ modeId: string; note: string; skillId?: string } | null>(null);

  // Manual sleep modal
  const [sleepModalOpen, setSleepModalOpen] = useState(false);
  const [manualSleepStart, setManualSleepStart] = useState(() => toLocalDateTimeInput(Date.now() - 8 * 3600000));
  const [manualSleepEnd, setManualSleepEnd] = useState(() => toLocalDateTimeInput(Date.now()));
  const [manualSleepQuality, setManualSleepQuality] = useState(4);
  const [manualSleepNote, setManualSleepNote] = useState('');
  const [editingSleep, setEditingSleep] = useState<ActivitySession | null>(null);

  // Allocation editor state
  const [draftAllocs, setDraftAllocs] = useState<AllocationCategory[]>(() =>
    [...state.allocations].sort((a, b) => a.order - b.order)
  );
  const [newCatModal, setNewCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatHours, setNewCatHours] = useState('1');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[0]);
  const [newCatIcon, setNewCatIcon] = useState('clock');
  const [presetName, setPresetName] = useState('');
  const [presetModalOpen, setPresetModalOpen] = useState(false);

  const selectedMode = nonSleepModes.find((m) => m.id === selectedModeId) || nonSleepModes[0];
  const cycle = getCycleWindow(state.settings.cycleStartHour, now);

  // Logged ms for selected mode today
  const modeLoggedTodayMs = useMemo(() => {
    if (!selectedMode) return 0;
    let total = state.sessions
      .filter((s) => s.modeId === selectedMode.id)
      .reduce((acc, s) => acc + sessionOverlapNetMs(s, cycle.start, cycle.end), 0);
    if (state.activeSession?.modeId === selectedMode.id) {
      total += activeElapsedMs(state.activeSession, now);
    }
    return total;
  }, [state.sessions, state.activeSession, selectedMode, cycle.start, cycle.end, now]);

  const isSelectedActive = state.activeSession?.modeId === selectedMode?.id;
  const activeElapsed = isSelectedActive ? activeElapsedMs(state.activeSession, now) : 0;
  const targetMs = (selectedMode?.hours || 1) * 3600000;
  const remainingTargetMs = Math.max(0, targetMs - modeLoggedTodayMs);

  const handleStartClick = () => {
    if (!selectedMode) return;
    if (state.sleepState.active) {
      onToast('Akhiri Sleep Mode terlebih dahulu sebelum memulai aktivitas.');
      return;
    }
    const skillId = selectedMode.id === 'skill' && selectedSkillId ? selectedSkillId : undefined;
    if (state.activeSession && state.activeSession.modeId !== selectedMode.id) {
      setPendingSwitchMode({ modeId: selectedMode.id, note: preNote, skillId });
      return;
    }
    onStartMode(selectedMode.id, preNote, skillId, selectedMode.hours * 60);
    setPreNote('');
  };

  // Sleep history & last 7 days chart
  const sleepSessions = useMemo(
    () => state.sessions.filter((s) => s.modeId === 'sleep').sort((a, b) => b.start - a.start),
    [state.sessions]
  );

  const sleepChartDays = useMemo(() => {
    const days: { label: string; hours: number; date: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now - i * MS_DAY);
      d.setHours(0, 0, 0, 0);
      const s = d.getTime();
      const e = s + MS_DAY;
      const ms = sleepSessions.reduce((acc, item) => acc + sessionOverlapNetMs(item, s, e), 0);
      days.push({
        label: d.toLocaleDateString('id-ID', { weekday: 'short' }),
        hours: Math.round((ms / 3600000) * 10) / 10,
        date: d.toISOString().slice(0, 10),
      });
    }
    return days;
  }, [sleepSessions, now]);

  const totalDraftHours = useMemo(
    () => Math.round(draftAllocs.reduce((sum, a) => sum + (Number(a.hours) || 0), 0) * 100) / 100,
    [draftAllocs]
  );
  const remainingDraftHours = Math.round((24 - totalDraftHours) * 100) / 100;

  const syncDraftFromState = () => {
    setDraftAllocs([...state.allocations].sort((a, b) => a.order - b.order));
  };

  const applyAllocations = () => {
    if (totalDraftHours > 24.001) {
      onToast(`Total alokasi melebihi 24 jam (${totalDraftHours} jam). Kurangi durasi terlebih dahulu.`);
      return;
    }
    const normalized = draftAllocs.map((a, idx) => ({ ...a, hours: Math.max(0, Number(a.hours) || 0), order: idx }));
    onUpdateAllocations(normalized);
    onToast('Alokasi 24 jam berhasil disimpan.');
  };

  const moveAlloc = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftAllocs.length) return;
    const copy = [...draftAllocs];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    setDraftAllocs(copy.map((c, i) => ({ ...c, order: i })));
  };

  const modeTasks = state.tasks.filter((t) => !t.archived && t.modeId === selectedMode?.id);
  const modeHistory = state.sessions
    .filter((s) => s.modeId === selectedMode?.id)
    .sort((a, b) => b.start - a.start);

  return (
    <div className="space-y-5">
      <BackHeader
        title="Time & Sleep System"
        subtitle="Fondasi 24 jam, Sleep Mode, dan Activity Mode berbasis timestamp nyata"
      />

      {/* Segmented Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-[#e4ecef] dark:bg-[#1b2a35] gap-1 max-w-full overflow-x-auto">
        {(
          [
            { id: 'modes', label: 'Activity Mode' },
            { id: 'sleep', label: 'Sleep System' },
            { id: 'alloc', label: 'Alokasi 24 Jam' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              if (item.id === 'alloc') syncDraftFromState();
            }}
            className={`px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-white dark:bg-[#142029] text-[#14232c] dark:text-[#e8eef2] shadow-sm'
                : 'text-[#526673] dark:text-[#9fb2be] hover:text-[#14232c] dark:hover:text-[#e8eef2]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ACTIVITY MODE */}
      {tab === 'modes' && selectedMode && (
        <div className="space-y-5">
          {/* Mode selector strip */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {nonSleepModes.map((m) => {
              const active = m.id === selectedMode.id;
              const running = state.activeSession?.modeId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedModeId(m.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--accent)] text-white border-transparent'
                      : 'bg-white dark:bg-[#142029] border-[#14232c]/[0.08] dark:border-white/[0.08] text-[#14232c] dark:text-[#e8eef2] hover:border-[var(--accent)]/40'
                  }`}
                >
                  <CategoryIcon name={m.icon} className="w-4 h-4" />
                  {m.name}
                  {running ? ' (Aktif)' : ''}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Timer Card */}
            <Card className="lg:col-span-7 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                    Target harian {selectedMode.hours} jam · Tercatat {formatDurationShort(modeLoggedTodayMs)}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#14232c] dark:text-[#e8eef2] mt-0.5">
                    {selectedMode.name} Mode
                  </h2>
                </div>
                <div className="inline-flex p-1 rounded-lg bg-[#e9eff2] dark:bg-[#1b2a35]">
                  {(['stopwatch', 'countdown'] as const).map((dm) => (
                    <button
                      key={dm}
                      type="button"
                      onClick={() => setTimerDisplayMode(dm)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                        timerDisplayMode === dm
                          ? 'bg-white dark:bg-[#142029] text-[#14232c] dark:text-[#e8eef2] shadow-sm'
                          : 'text-[#526673] dark:text-[#9fb2be]'
                      }`}
                    >
                      {dm === 'stopwatch' ? 'Stopwatch' : 'Countdown'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="py-6 text-center rounded-2xl bg-[#f4f7f9] dark:bg-[#0f1920]">
                <div className="font-display text-5xl sm:text-6xl font-bold tabular-nums tracking-tight text-[#14232c] dark:text-[#e8eef2]">
                  {timerDisplayMode === 'stopwatch'
                    ? formatClock(activeElapsed)
                    : formatClock(remainingTargetMs)}
                </div>
                <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-2">
                  {isSelectedActive
                    ? state.activeSession?.pausedAt
                      ? 'Sesi dijeda · Tekan Lanjut untuk melanjutkan'
                      : 'Sesi aktif · Diitung dari timestamp nyata'
                    : timerDisplayMode === 'countdown'
                      ? 'Sisa menuju target harian'
                      : 'Siap memulai sesi baru'}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[#526673] dark:text-[#9fb2be] tabular-nums">
                  <span>Progres hari ini</span>
                  <span>
                    {formatDurationShort(modeLoggedTodayMs)} / {selectedMode.hours}j (
                    {Math.min(100, Math.round((modeLoggedTodayMs / Math.max(1, targetMs)) * 100))}%)
                  </span>
                </div>
                <ProgressBar value={modeLoggedTodayMs} max={targetMs} color={selectedMode.color} height="h-2.5" />
              </div>

              {selectedMode.id === 'skill' && state.skills.length > 0 && !isSelectedActive && (
                <Field label="Hubungkan dengan skill (opsional)">
                  <Select value={selectedSkillId} onChange={(e) => setSelectedSkillId(e.target.value)}>
                    <option value="">Umum (tanpa skill spesifik)</option>
                    {state.skills.map((sk) => (
                      <option key={sk.id} value={sk.id}>
                        {sk.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}

              <Field label={isSelectedActive ? 'Catatan sesi aktif' : 'Rencana / catatan sesi (sebelum mulai)'}>
                <Input
                  value={isSelectedActive ? state.activeSession?.note || '' : preNote}
                  onChange={(e) =>
                    isSelectedActive ? onUpdateActiveNote(e.target.value) : setPreNote(e.target.value)
                  }
                  placeholder="Contoh: Latihan kosakata bahasa Inggris 20 menit"
                />
              </Field>

              <div className="flex flex-wrap gap-3">
                {!isSelectedActive ? (
                  <Button size="lg" onClick={handleStartClick} className="flex-1 min-w-[160px]">
                    <Play className="w-4 h-4" />
                    Mulai {selectedMode.name}
                  </Button>
                ) : (
                  <>
                    <Button size="lg" variant="secondary" onClick={onTogglePauseActive} className="flex-1">
                      {state.activeSession?.pausedAt ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                      {state.activeSession?.pausedAt ? 'Resume' : 'Pause'}
                    </Button>
                    <Button size="lg" onClick={onFinishActive} className="flex-1">
                      <Square className="w-4 h-4" />
                      Finish
                    </Button>
                  </>
                )}
              </div>
            </Card>

            {/* Right: Mode To-do list */}
            <Card className="lg:col-span-5 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#14232c] dark:text-[#e8eef2]">
                  To-do {selectedMode.name}
                </h3>
                <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                  Terhubung langsung dengan Task Center
                </p>
              </div>
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!quickTaskTitle.trim()) return;
                  onQuickAddTask(quickTaskTitle.trim(), selectedMode.id, quickTaskType);
                  setQuickTaskTitle('');
                }}
              >
                <Input
                  value={quickTaskTitle}
                  onChange={(e) => setQuickTaskTitle(e.target.value)}
                  placeholder="Tambah tugas cepat untuk mode ini..."
                />
                <div className="flex gap-2">
                  <Select
                    value={quickTaskType}
                    onChange={(e) => setQuickTaskType(e.target.value as 'Permanent' | 'Temporary')}
                  >
                    <option value="Temporary">Sementara</option>
                    <option value="Permanent">Permanen (Harian)</option>
                  </Select>
                  <Button type="submit" size="md">
                    <Plus className="w-4 h-4" />
                    Tambah
                  </Button>
                </div>
              </form>

              {modeTasks.length === 0 ? (
                <p className="text-sm text-[#6c808c] py-4 text-center">
                  Belum ada tugas khusus untuk mode ini.
                </p>
              ) : (
                <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
                  {modeTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onToggleTask(t.id)}
                      className="w-full py-2.5 flex items-start gap-2.5 text-left min-h-[44px]"
                    >
                      {t.done ? (
                        <CheckCircle2 className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#94a8b3] mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className={`text-sm ${t.done ? 'line-through text-[#6c808c]' : 'text-[#14232c] dark:text-[#e8eef2]'}`}>
                          {t.title}
                        </p>
                        <p className="text-[11px] text-[#6c808c]">
                          {t.type} · {t.priority}
                          {t.isDemo ? (
                            <>
                              {' '}
                              · <DemoLabel />
                            </>
                          ) : null}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Session History for this Mode */}
          <Card>
            <h3 className="font-display text-base font-bold text-[#14232c] dark:text-[#e8eef2] mb-3">
              Riwayat Sesi {selectedMode.name}
            </h3>
            {modeHistory.length === 0 ? (
              <EmptyState
                title="Belum ada riwayat sesi"
                description="Mulai sesi di atas untuk mencatat durasi dan catatan aktivitasmu."
              />
            ) : (
              <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
                {modeHistory.slice(0, 20).map((s) => {
                  const skillName = s.skillId ? state.skills.find((k) => k.id === s.skillId)?.name : undefined;
                  return (
                    <div key={s.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#14232c] dark:text-[#e8eef2]">
                          {s.note || selectedMode.name}
                          {skillName ? ` · ${skillName}` : ''}
                        </p>
                        <p className="text-xs text-[#6c808c] tabular-nums mt-0.5">
                          {new Date(s.start).toLocaleString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          –{' '}
                          {new Date(s.end).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          {s.isDemo ? (
                            <>
                              {' '}
                              · <DemoLabel />
                            </>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-semibold tabular-nums text-[var(--accent)]">
                          {formatDurationShort(sessionNetMs(s))}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteSession(s.id)}
                          aria-label="Hapus sesi"
                          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#6c808c] hover:text-[#9b2c2c] hover:bg-[#fae8e8] dark:hover:bg-[#3a1f22]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: SLEEP SYSTEM */}
      {tab === 'sleep' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#14232c] dark:text-[#e8eef2]">
                    Sleep Mode
                  </h2>
                  <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                    Timestamp disimpan persisten & akurat melewati tengah malam
                  </p>
                </div>
                <Moon className="w-6 h-6 text-[var(--accent)] shrink-0" />
              </div>

              <div className="py-6 text-center rounded-2xl bg-[#f4f7f9] dark:bg-[#0f1920]">
                <div className="font-display text-5xl font-bold tabular-nums text-[#14232c] dark:text-[#e8eef2]">
                  {state.sleepState.active ? formatClock(now - state.sleepState.active.start) : '00:00:00'}
                </div>
                <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-2">
                  {state.sleepState.active
                    ? `Mulai tidur: ${new Date(state.sleepState.active.start).toLocaleString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : `Target tidur: ${state.sleepState.targetHours} jam/hari`}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button size="lg" onClick={onToggleSleep} className="flex-1">
                  {state.sleepState.active ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  {state.sleepState.active ? 'Wake Up' : 'Start Sleep'}
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={() => {
                    setEditingSleep(null);
                    setManualSleepStart(toLocalDateTimeInput(Date.now() - 8 * 3600000));
                    setManualSleepEnd(toLocalDateTimeInput(Date.now()));
                    setManualSleepQuality(4);
                    setManualSleepNote('');
                    setSleepModalOpen(true);
                  }}
                >
                  <Plus className="w-4 h-4" />
                  Catat Manual
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#14232c]/[0.06] dark:border-white/[0.07]">
                <Field label="Target tidur (jam)">
                  <Input
                    type="number"
                    min={1}
                    max={14}
                    step={0.5}
                    value={state.sleepState.targetHours}
                    onChange={(e) => onSetSleepTarget(Math.max(1, Math.min(14, Number(e.target.value) || 8)))}
                  />
                </Field>
                <Field label="Awal siklus harian">
                  <Select
                    value={state.settings.cycleStartHour}
                    onChange={(e) => onSetCycleStartHour(Number(e.target.value))}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </Card>

            {/* 7-day Sleep Chart */}
            <Card className="lg:col-span-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#14232c] dark:text-[#e8eef2]">
                  Durasi Tidur 7 Hari Terakhir
                </h3>
                <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                  Garis putus menandai target {state.sleepState.targetHours} jam
                </p>
              </div>
              <div className="flex items-end justify-between gap-2 h-48 pt-6 relative">
                {sleepChartDays.map((d) => {
                  const maxH = Math.max(10, state.sleepState.targetHours + 2);
                  const pct = Math.min(100, (d.hours / maxH) * 100);
                  return (
                    <div key={d.date} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                      <span className="text-[11px] font-medium tabular-nums text-[#526673] dark:text-[#9fb2be]">
                        {d.hours > 0 ? `${d.hours}j` : '-'}
                      </span>
                      <div className="w-full max-w-[36px] flex-1 flex items-end">
                        <div
                          className="w-full rounded-t-lg transition-all duration-300"
                          style={{
                            height: `${Math.max(4, pct)}%`,
                            backgroundColor:
                              d.hours >= state.sleepState.targetHours
                                ? 'var(--accent)'
                                : d.hours > 0
                                  ? '#4f6d7a'
                                  : '#d8e2e7',
                          }}
                        />
                      </div>
                      <span className="text-xs text-[#6c808c]">{d.label}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <Card>
            <h3 className="font-display text-base font-bold text-[#14232c] dark:text-[#e8eef2] mb-3">
              Riwayat Tidur
            </h3>
            {sleepSessions.length === 0 ? (
              <EmptyState
                title="Belum ada riwayat tidur"
                description="Tekan Start Sleep sebelum tidur atau tambahkan catatan manual."
              />
            ) : (
              <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
                {sleepSessions.map((s) => (
                  <div key={s.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#14232c] dark:text-[#e8eef2]">
                        {formatDurationShort(sessionNetMs(s))}
                        {s.sleepQuality ? ` · Kualitas ${s.sleepQuality}/5` : ''}
                        {s.isDemo ? (
                          <>
                            {' '}
                            · <DemoLabel />
                          </>
                        ) : null}
                      </p>
                      <p className="text-xs text-[#6c808c] tabular-nums mt-0.5">
                        {new Date(s.start).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        →{' '}
                        {new Date(s.end).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                      {s.note && <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-1">{s.note}</p>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingSleep(s);
                          setManualSleepStart(toLocalDateTimeInput(s.start));
                          setManualSleepEnd(toLocalDateTimeInput(s.end));
                          setManualSleepQuality(s.sleepQuality || 4);
                          setManualSleepNote(s.note || '');
                          setSleepModalOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(s.id)}
                        aria-label="Hapus riwayat tidur"
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#6c808c] hover:text-[#9b2c2c]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: 24H ALLOCATION */}
      {tab === 'alloc' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-5 space-y-5">
              <div className="flex justify-center">
                <AllocationDonut allocations={draftAllocs} size={210} />
              </div>
              <AllocationTimelineBar allocations={draftAllocs} />
              <div className="p-3.5 rounded-xl bg-[#f4f7f9] dark:bg-[#0f1920] text-sm flex items-center justify-between">
                <span className="text-[#526673] dark:text-[#9fb2be]">Total alokasi</span>
                <span
                  className={`font-display font-bold tabular-nums ${
                    totalDraftHours > 24.001
                      ? 'text-[#9b2c2c] dark:text-[#fca5a5]'
                      : 'text-[#14232c] dark:text-[#e8eef2]'
                  }`}
                >
                  {totalDraftHours} / 24 jam
                </span>
              </div>
              {totalDraftHours > 24.001 && (
                <p className="text-xs text-[#9b2c2c] dark:text-[#fca5a5]">
                  Alokasi melebihi 24 jam sebesar {(totalDraftHours - 24).toFixed(1)} jam. Harap kurangi salah satu kategori.
                </p>
              )}
              {remainingDraftHours > 0.01 && (
                <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                  Sisa alokasi yang belum terbagi: {remainingDraftHours} jam.
                </p>
              )}

              {/* Presets */}
              <div className="pt-4 border-t border-[#14232c]/[0.06] dark:border-white/[0.07] space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">Preset Alokasi</p>
                  <button
                    type="button"
                    onClick={() => setPresetModalOpen(true)}
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    + Simpan Preset
                  </button>
                </div>
                <div className="space-y-2">
                  {state.presets.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#f4f7f9] dark:bg-[#0f1920]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDraftAllocs(p.allocations.map((a, i) => ({ ...a, order: i })));
                          onToast(`Preset "${p.name}" dimuat. Klik Simpan Perubahan.`);
                        }}
                        className="text-left min-w-0 flex-1"
                      >
                        <p className="text-sm font-medium text-[#14232c] dark:text-[#e8eef2] truncate">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-[#6c808c] truncate">{p.description}</p>
                      </button>
                      {!p.id.startsWith('preset-') && (
                        <button
                          type="button"
                          onClick={() => onDeletePreset(p.id)}
                          aria-label="Hapus preset"
                          className="p-2 text-[#6c808c] hover:text-[#9b2c2c]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <Card className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#14232c] dark:text-[#e8eef2]">
                  Kelola Kategori 24 Jam
                </h2>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setDraftAllocs(DEFAULT_ALLOCATIONS.map((c) => ({ ...c })));
                      onToast('Diatur ulang ke bawaan. Klik Simpan Perubahan.');
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Bawaan
                  </Button>
                  <Button size="sm" onClick={() => setNewCatModal(true)}>
                    <Plus className="w-3.5 h-3.5" />
                    Kategori
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                {draftAllocs.map((cat, idx) => (
                  <div
                    key={cat.id}
                    className="p-3.5 rounded-xl bg-[#f7f9fa] dark:bg-[#0f1920] border border-[#14232c]/[0.06] dark:border-white/[0.06] space-y-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: cat.color }}
                      >
                        <CategoryIcon name={cat.icon} className="w-4 h-4" />
                      </span>
                      <Input
                        value={cat.name}
                        onChange={(e) => {
                          const v = e.target.value;
                          setDraftAllocs((prev) => prev.map((c) => (c.id === cat.id ? { ...c, name: v } : c)));
                        }}
                        aria-label="Nama kategori"
                      />
                      <div className="w-24 shrink-0">
                        <Input
                          type="number"
                          min={0}
                          max={24}
                          step={0.5}
                          value={cat.hours}
                          onChange={(e) => {
                            const v = Math.max(0, Number(e.target.value) || 0);
                            setDraftAllocs((prev) => prev.map((c) => (c.id === cat.id ? { ...c, hours: v } : c)));
                          }}
                          aria-label="Durasi jam"
                        />
                      </div>
                      <span className="text-xs text-[#6c808c] shrink-0">jam</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {CATEGORY_COLORS.slice(0, 6).map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() =>
                              setDraftAllocs((prev) => prev.map((c) => (c.id === cat.id ? { ...c, color: col } : c)))
                            }
                            className={`w-6 h-6 rounded-full border-2 ${
                              cat.color === col ? 'border-[#14232c] dark:border-white scale-110' : 'border-transparent'
                            }`}
                            style={{ backgroundColor: col }}
                            aria-label={`Pilih warna ${col}`}
                          />
                        ))}
                        <Select
                          value={cat.icon}
                          onChange={(e) =>
                            setDraftAllocs((prev) =>
                              prev.map((c) => (c.id === cat.id ? { ...c, icon: e.target.value } : c))
                            )
                          }
                          className="!w-auto !min-h-[34px] !py-1 !px-2 !text-xs ml-1"
                        >
                          {CATEGORY_ICONS.map((ic) => (
                            <option key={ic} value={ic}>
                              {ic}
                            </option>
                          ))}
                        </Select>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveAlloc(idx, -1)}
                          disabled={idx === 0}
                          className="p-2 rounded-lg text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35] disabled:opacity-30"
                          aria-label="Geser naik"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveAlloc(idx, 1)}
                          disabled={idx === draftAllocs.length - 1}
                          className="p-2 rounded-lg text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35] disabled:opacity-30"
                          aria-label="Geser turun"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        {!cat.isSleep && (
                          <button
                            type="button"
                            onClick={() => setDraftAllocs((prev) => prev.filter((c) => c.id !== cat.id))}
                            className="p-2 rounded-lg text-[#6c808c] hover:text-[#9b2c2c]"
                            aria-label="Hapus kategori"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <Button size="lg" onClick={applyAllocations} disabled={totalDraftHours > 24.001}>
                  Simpan Perubahan Alokasi
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Confirm switching active mode */}
      <ConfirmDialog
        open={Boolean(pendingSwitchMode)}
        title="Sesi lain sedang berjalan"
        message={`Saat ini "${state.activeSession?.modeName}" masih aktif. Selesaikan sesi sebelumnya dan mulai mode baru?`}
        confirmLabel="Selesaikan & Mulai Baru"
        cancelLabel="Batal"
        onCancel={() => setPendingSwitchMode(null)}
        onConfirm={() => {
          if (pendingSwitchMode) {
            onFinishActive();
            onStartMode(pendingSwitchMode.modeId, pendingSwitchMode.note, pendingSwitchMode.skillId);
            setPreNote('');
          }
          setPendingSwitchMode(null);
        }}
      />

      {/* Manual Sleep Modal */}
      <Modal
        open={sleepModalOpen}
        onClose={() => setSleepModalOpen(false)}
        title={editingSleep ? 'Koreksi Riwayat Tidur' : 'Catat Tidur Manual'}
        subtitle="Pastikan waktu bangun lebih akhir daripada waktu tidur."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const startMs = new Date(manualSleepStart).getTime();
            const endMs = new Date(manualSleepEnd).getTime();
            if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
              onToast('Waktu bangun harus setelah waktu tidur.');
              return;
            }
            if (editingSleep) {
              onUpdateSession({
                ...editingSleep,
                start: startMs,
                end: endMs,
                sleepQuality: manualSleepQuality,
                note: manualSleepNote,
              });
              onToast('Riwayat tidur diperbarui.');
            } else {
              onAddManualSleep(startMs, endMs, manualSleepQuality, manualSleepNote);
            }
            setSleepModalOpen(false);
          }}
        >
          <Field label="Waktu mulai tidur">
            <Input
              type="datetime-local"
              value={manualSleepStart}
              onChange={(e) => setManualSleepStart(e.target.value)}
              required
            />
          </Field>
          <Field label="Waktu bangun">
            <Input
              type="datetime-local"
              value={manualSleepEnd}
              onChange={(e) => setManualSleepEnd(e.target.value)}
              required
            />
          </Field>
          <Field label="Kualitas tidur (opsional)">
            <Select value={manualSleepQuality} onChange={(e) => setManualSleepQuality(Number(e.target.value))}>
              <option value={5}>5 — Sangat nyenyak</option>
              <option value={4}>4 — Nyenyak</option>
              <option value={3}>3 — Cukup</option>
              <option value={2}>2 — Kurang nyenyak</option>
              <option value={1}>1 — Gelisah</option>
            </Select>
          </Field>
          <Field label="Catatan">
            <Textarea
              value={manualSleepNote}
              onChange={(e) => setManualSleepNote(e.target.value)}
              placeholder="Contoh: Lupa tekan Start Sleep jam 22:30"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSleepModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>

      {/* Add Category Modal */}
      <Modal open={newCatModal} onClose={() => setNewCatModal(false)} title="Tambah Kategori 24 Jam">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newCatName.trim()) return;
            setDraftAllocs((prev) => [
              ...prev,
              {
                id: uid('mode'),
                name: newCatName.trim(),
                hours: Math.max(0, Number(newCatHours) || 0),
                color: newCatColor,
                icon: newCatIcon,
                order: prev.length,
              },
            ]);
            setNewCatName('');
            setNewCatHours('1');
            setNewCatModal(false);
          }}
        >
          <Field label="Nama kategori">
            <Input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Contoh: Ibadah, Sekolah, Riset"
              required
            />
          </Field>
          <Field label="Target durasi (jam)" hint={`Sisa saat ini: ${remainingDraftHours}j`}>
            <Input
              type="number"
              step={0.5}
              min={0}
              max={24}
              value={newCatHours}
              onChange={(e) => setNewCatHours(e.target.value)}
            />
          </Field>
          <Field label="Ikon">
            <Select value={newCatIcon} onChange={(e) => setNewCatIcon(e.target.value)}>
              {CATEGORY_ICONS.map((ic) => (
                <option key={ic} value={ic}>
                  {ic}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Warna">
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setNewCatColor(col)}
                  className={`w-8 h-8 rounded-full border-2 ${
                    newCatColor === col ? 'border-[#14232c] dark:border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewCatModal(false)}>
              Batal
            </Button>
            <Button type="submit">Tambahkan</Button>
          </div>
        </form>
      </Modal>

      {/* Save Preset Modal */}
      <Modal open={presetModalOpen} onClose={() => setPresetModalOpen(false)} title="Simpan sebagai Preset">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!presetName.trim()) return;
            if (totalDraftHours > 24.001) {
              onToast('Total alokasi preset tidak boleh melebihi 24 jam.');
              return;
            }
            onSavePreset({
              id: uid('custom_preset'),
              name: presetName.trim(),
              description: `Total ${totalDraftHours} jam · ${draftAllocs.length} kategori`,
              allocations: draftAllocs.map((a, i) => ({ ...a, order: i })),
            });
            setPresetName('');
            setPresetModalOpen(false);
          }}
        >
          <Field label="Nama preset">
            <Input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Contoh: Minggu Ujian"
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPresetModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Preset</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

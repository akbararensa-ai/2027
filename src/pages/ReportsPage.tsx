import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { BackHeader, Button, Card, Input, ProgressBar } from '../components/UI';
import type { AppState } from '../types';
import {
  dateToISO,
  downloadTextFile,
  formatCurrency,
  formatDateID,
  formatDurationShort,
  getPeriodRange,
  sessionOverlapNetMs,
  todayISO,
} from '../utils/time';

interface ReportsPageProps {
  state: AppState;
  onToast: (msg: string) => void;
}

export function ReportsPage({ state, onToast }: ReportsPageProps) {
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'year' | 'custom'>('today');
  const [customStart, setCustomStart] = useState(todayISO());
  const [customEnd, setCustomEnd] = useState(todayISO());

  const cur = state.settings.currencySymbol || 'Rp';
  const range = useMemo(
    () => getPeriodRange(period, state.settings.cycleStartHour, customStart, customEnd),
    [period, state.settings.cycleStartHour, customStart, customEnd]
  );

  const rangeStartISO = dateToISO(new Date(range.start));
  const rangeEndISO = dateToISO(new Date(range.end - 1));

  // Real session breakdown
  const { byMode, totalTrackedMs, sleepMs, skillMs, exerciseMs, freeMs, bySkill } = useMemo(() => {
    const modeMap: Record<string, { name: string; ms: number; color: string }> = {};
    const skillMap: Record<string, { name: string; ms: number }> = {};
    let total = 0;
    let sleep = 0;
    let skill = 0;
    let exercise = 0;
    let free = 0;

    for (const s of state.sessions) {
      const ms = sessionOverlapNetMs(s, range.start, range.end);
      if (ms <= 0) continue;
      const alloc = state.allocations.find((a) => a.id === s.modeId);
      if (!modeMap[s.modeId]) {
        modeMap[s.modeId] = { name: alloc?.name || s.modeName, ms: 0, color: alloc?.color || '#0d7c80' };
      }
      modeMap[s.modeId].ms += ms;
      total += ms;
      if (s.modeId === 'sleep') sleep += ms;
      if (s.modeId === 'skill') skill += ms;
      if (s.modeId === 'exercise') exercise += ms;
      if (s.modeId === 'free') free += ms;
      if (s.skillId) {
        const sk = state.skills.find((k) => k.id === s.skillId);
        if (!skillMap[s.skillId]) skillMap[s.skillId] = { name: sk?.name || 'Skill', ms: 0 };
        skillMap[s.skillId].ms += ms;
      }
    }
    return {
      byMode: Object.values(modeMap).sort((a, b) => b.ms - a.ms),
      totalTrackedMs: total,
      sleepMs: sleep,
      skillMs: skill,
      exerciseMs: exercise,
      freeMs: free,
      bySkill: Object.values(skillMap).sort((a, b) => b.ms - a.ms),
    };
  }, [state.sessions, state.allocations, state.skills, range.start, range.end]);

  // Tasks completed in range
  const completedTasks = useMemo(() => {
    return state.tasks.filter((t) => {
      if (t.completionHistory.some((h) => h.date >= rangeStartISO && h.date <= rangeEndISO)) return true;
      if (t.done && t.completedAt && t.completedAt >= range.start && t.completedAt <= range.end) return true;
      return false;
    });
  }, [state.tasks, rangeStartISO, rangeEndISO, range.start, range.end]);

  // Notes written in range
  const rangeNotes = useMemo(
    () => state.notes.filter((n) => n.date >= rangeStartISO && n.date <= rangeEndISO),
    [state.notes, rangeStartISO, rangeEndISO]
  );

  // Money flow in range (transfers excluded from income/expense)
  const rangeTx = useMemo(
    () => state.transactions.filter((tx) => tx.date >= rangeStartISO && tx.date <= rangeEndISO),
    [state.transactions, rangeStartISO, rangeEndISO]
  );
  const income = rangeTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = rangeTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  // Achievements / memories added in range
  const rangeAchievements = useMemo(() => {
    return state.jars
      .filter((j) => j.id === 'jar_achievement' || j.name.toLowerCase().includes('achievement'))
      .flatMap((j) => j.entries.filter((e) => e.date >= rangeStartISO && e.date <= rangeEndISO));
  }, [state.jars, rangeStartISO, rangeEndISO]);

  // Habits completed in range
  const habitCheckins = useMemo(() => {
    return state.habits.reduce(
      (sum, h) => sum + h.completedDates.filter((d) => d >= rangeStartISO && d <= rangeEndISO).length,
      0
    );
  }, [state.habits, rangeStartISO, rangeEndISO]);

  const exportReportText = () => {
    const lines = [
      `myLiFEOS 2.0 — Automatic Life Recap`,
      `Periode: ${range.label}`,
      `Total waktu tercatat: ${formatDurationShort(totalTrackedMs)}`,
      `Tidur: ${formatDurationShort(sleepMs)}`,
      `Belajar skill: ${formatDurationShort(skillMs)}`,
      `Olahraga: ${formatDurationShort(exerciseMs)}`,
      `Waktu bebas: ${formatDurationShort(freeMs)}`,
      `Tugas selesai: ${completedTasks.length}`,
      `Jurnal ditulis: ${rangeNotes.length}`,
      `Pemasukan: ${formatCurrency(income, cur)}`,
      `Pengeluaran: ${formatCurrency(expense, cur)}`,
      `Kebiasaan selesai: ${habitCheckins}`,
      `Pencapaian baru: ${rangeAchievements.length}`,
      '',
      'Rincian Skill:',
      ...(bySkill.length ? bySkill.map((s) => `- ${s.name}: ${formatDurationShort(s.ms)}`) : ['- Belum ada']),
      '',
      'Rincian Jurnal:',
      ...(rangeNotes.length ? rangeNotes.map((n) => `- ${formatDateID(n.date)}: ${n.title}`) : ['- Belum ada']),
    ];
    downloadTextFile(`myLiFEOS-recap-${todayISO()}.txt`, lines.join('\n'));
    onToast('Laporan diekspor sebagai teks.');
  };

  return (
    <div className="space-y-5">
      <BackHeader
        title="Reports & Life Recap"
        subtitle="Ringkasan otomatis berdasarkan data nyata yang kamu catat"
        action={
          <div className="flex gap-2 no-print">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              Cetak
            </Button>
            <Button size="sm" onClick={exportReportText}>
              <Download className="w-4 h-4" />
              Ekspor
            </Button>
          </div>
        }
      />

      {/* Period Picker */}
      <Card className="space-y-3 no-print">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'today', label: 'Hari ini' },
              { id: 'week', label: 'Minggu ini' },
              { id: 'month', label: 'Bulan ini' },
              { id: 'year', label: 'Tahun ini' },
              { id: 'custom', label: 'Rentang khusus' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium transition-colors ${
                period === p.id
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[#f4f7f9] dark:bg-[#0f1920] text-[#526673] dark:text-[#9fb2be]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
            <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
          </div>
        )}
      </Card>

      {/* Core Metric Answers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card>
          <p className="text-xs text-[#6c808c]">Total waktu tercatat</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1">{formatDurationShort(totalTrackedMs)}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#6c808c]">Durasi tidur</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1">{formatDurationShort(sleepMs)}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#6c808c]">Belajar skill</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1 text-[var(--accent)]">{formatDurationShort(skillMs)}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#6c808c]">Olahraga</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1">{formatDurationShort(exerciseMs)}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#6c808c]">Waktu bebas tercatat</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1">{formatDurationShort(freeMs)}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#6c808c]">Tugas selesai</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1">{completedTasks.length}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#6c808c]">Jurnal ditulis</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1">{rangeNotes.length}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#6c808c]">Check-in kebiasaan</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1">{habitCheckins}</p>
        </Card>
      </div>

      {/* Natural Language Automatic Recap */}
      <Card className="space-y-4">
        <h2 className="font-display text-lg font-bold">Ringkasan Otomatis · {range.label}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#3c505c] dark:text-[#b2c4cf]">
          <div className="space-y-2">
            <p>
              <strong className="text-[#14232c] dark:text-[#e8eef2]">Skill yang dipelajari:</strong>{' '}
              {bySkill.length > 0
                ? bySkill.map((s) => `${s.name} (${formatDurationShort(s.ms)})`).join(', ')
                : 'Belum ada sesi skill tercatat.'}
            </p>
            <p>
              <strong className="text-[#14232c] dark:text-[#e8eef2]">Uang masuk & keluar:</strong>{' '}
              Masuk {formatCurrency(income, cur)} · Keluar {formatCurrency(expense, cur)}
            </p>
            <p>
              <strong className="text-[#14232c] dark:text-[#e8eef2]">Pencapaian baru:</strong>{' '}
              {rangeAchievements.length > 0
                ? rangeAchievements.map((a) => a.title).join(', ')
                : 'Belum ada entri di Achievement Jar pada periode ini.'}
            </p>
          </div>
          <div className="space-y-2">
            <p>
              <strong className="text-[#14232c] dark:text-[#e8eef2]">Catatan jurnal:</strong>{' '}
              {rangeNotes.length > 0
                ? rangeNotes.slice(0, 4).map((n) => n.title).join(' · ')
                : 'Belum ada catatan jurnal pada periode ini.'}
            </p>
            <p>
              <strong className="text-[#14232c] dark:text-[#e8eef2]">Tugas selesai:</strong>{' '}
              {completedTasks.length > 0
                ? completedTasks.slice(0, 4).map((t) => t.title).join(' · ')
                : 'Belum ada tugas diselesaikan pada periode ini.'}
            </p>
          </div>
        </div>
      </Card>

      {/* Visual Time Distribution */}
      <Card className="space-y-4">
        <h3 className="font-display text-base font-bold">Distribusi Waktu Aktual</h3>
        {byMode.length === 0 ? (
          <p className="text-sm text-[#6c808c]">
            Belum ada sesi aktivitas tercatat pada periode ini. Waktu yang tidak dicatat tidak dianggap produktif otomatis.
          </p>
        ) : (
          <div className="space-y-3">
            {byMode.map((item) => (
              <div key={item.name} className="space-y-1">
                <div className="flex justify-between text-sm tabular-nums">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-[#526673] dark:text-[#9fb2be]">
                    {formatDurationShort(item.ms)} ({Math.round((item.ms / Math.max(1, totalTrackedMs)) * 100)}%)
                  </span>
                </div>
                <ProgressBar value={item.ms} max={totalTrackedMs} color={item.color} height="h-2.5" />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

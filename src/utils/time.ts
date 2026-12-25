import type { ActiveSession, ActivitySession } from '../types';

export const MS_HOUR = 3600000;
export const MS_DAY = 86400000;

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nowTimeHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function dateToISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function weekStamp(d = new Date()): string {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  const diff = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - diff);
  return dateToISO(copy);
}

export function monthStamp(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getCycleWindow(cycleStartHour: number, refMs = Date.now()): { start: number; end: number } {
  const d = new Date(refMs);
  const start = new Date(d);
  start.setHours(cycleStartHour, 0, 0, 0);
  if (d.getTime() < start.getTime()) {
    start.setDate(start.getDate() - 1);
  }
  return { start: start.getTime(), end: start.getTime() + MS_DAY };
}

export function overlapMs(startA: number, endA: number, startB: number, endB: number): number {
  return Math.max(0, Math.min(endA, endB) - Math.max(startA, startB));
}

export function activeElapsedMs(session: ActiveSession | null, now = Date.now()): number {
  if (!session) return 0;
  const effectiveEnd = session.pausedAt ?? now;
  return Math.max(0, effectiveEnd - session.start - session.totalPausedMs);
}

export function sessionNetMs(session: ActivitySession): number {
  return Math.max(0, session.end - session.start - (session.pausedMs || 0));
}

export function sessionOverlapNetMs(
  session: { start: number; end: number; pausedMs?: number },
  rangeStart: number,
  rangeEnd: number
): number {
  const raw = overlapMs(session.start, session.end, rangeStart, rangeEnd);
  if (raw <= 0) return 0;
  const totalSpan = Math.max(1, session.end - session.start);
  const ratio = raw / totalSpan;
  const pausedPortion = (session.pausedMs || 0) * ratio;
  return Math.max(0, raw - pausedPortion);
}

export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDurationShort(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}j`;
  return `${h}j ${m}m`;
}

export function formatCurrency(amount: number, symbol = 'Rp'): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}${symbol}${Math.abs(Math.round(amount)).toLocaleString('id-ID')}`;
}

export function formatDateID(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function toLocalDateTimeInput(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function escapeCSV(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function isSameDayStamp(ts: number, iso: string): boolean {
  return dateToISO(new Date(ts)) === iso;
}

export function getPeriodRange(period: 'today' | 'week' | 'month' | 'year' | 'custom', cycleStartHour: number, customStart?: string, customEnd?: string): { start: number; end: number; label: string } {
  const now = Date.now();
  const todayWin = getCycleWindow(cycleStartHour, now);
  if (period === 'today') {
    return { start: todayWin.start, end: todayWin.end, label: 'Hari ini' };
  }
  if (period === 'week') {
    const d = new Date(todayWin.start);
    const diff = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - diff);
    return { start: d.getTime(), end: d.getTime() + 7 * MS_DAY, label: 'Minggu ini' };
  }
  if (period === 'month') {
    const d = new Date();
    const s = new Date(d.getFullYear(), d.getMonth(), 1, cycleStartHour, 0, 0, 0);
    const e = new Date(d.getFullYear(), d.getMonth() + 1, 1, cycleStartHour, 0, 0, 0);
    return { start: s.getTime(), end: e.getTime(), label: 'Bulan ini' };
  }
  if (period === 'year') {
    const d = new Date();
    const s = new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0);
    const e = new Date(d.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
    return { start: s.getTime(), end: e.getTime(), label: 'Tahun ini' };
  }
  const s = customStart ? new Date(`${customStart}T00:00:00`).getTime() : todayWin.start;
  const e = customEnd ? new Date(`${customEnd}T23:59:59`).getTime() : todayWin.end;
  return {
    start: Number.isFinite(s) ? s : todayWin.start,
    end: Number.isFinite(e) && e >= s ? e : todayWin.end,
    label: `${customStart || todayISO()} – ${customEnd || todayISO()}`,
  };
}

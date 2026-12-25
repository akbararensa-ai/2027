import { createSeedState, DEFAULT_ALLOCATIONS, DEFAULT_PRESETS, LEGACY_V1_KEY, STORAGE_KEY } from '../data/defaults';
import type { AppState, JournalNote, MemoryJar, MoneyTransaction, PiggyBank, TaskItem } from '../types';
import { monthStamp, todayISO, uid, weekStamp } from './time';

export function rolloverTasks(tasks: TaskItem[]): TaskItem[] {
  const day = todayISO();
  const wk = weekStamp();
  const mo = monthStamp();

  return tasks.map((task) => {
    if (task.archived) return task;
    let stamp = '';
    if (task.type === 'Permanent' || task.type === 'Daily') stamp = day;
    else if (task.type === 'Weekly') stamp = wk;
    else if (task.type === 'Monthly') stamp = mo;
    else return task;

    if (task.lastRolloverStamp !== stamp) {
      return {
        ...task,
        done: false,
        subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
        lastRolloverStamp: stamp,
      };
    }
    return task;
  });
}

function mergeWithDefaults(raw: Partial<AppState>): AppState {
  const base = createSeedState(false);
  return {
    ...base,
    ...raw,
    version: 2,
    allocations: Array.isArray(raw.allocations) && raw.allocations.length > 0 ? raw.allocations : DEFAULT_ALLOCATIONS.map((c) => ({ ...c })),
    presets: Array.isArray(raw.presets) && raw.presets.length > 0 ? raw.presets : DEFAULT_PRESETS.map((p) => ({ ...p, allocations: p.allocations.map((a) => ({ ...a })) })),
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    activeSession: raw.activeSession ?? null,
    sleepState: raw.sleepState ? { active: raw.sleepState.active ?? null, targetHours: Number(raw.sleepState.targetHours) || 8 } : { active: null, targetHours: 8 },
    tasks: Array.isArray(raw.tasks) ? rolloverTasks(raw.tasks) : [],
    notes: Array.isArray(raw.notes) ? raw.notes : [],
    journalDraft: raw.journalDraft ?? null,
    jars: Array.isArray(raw.jars) && raw.jars.length > 0 ? raw.jars : base.jars,
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    budgets: Array.isArray(raw.budgets) ? raw.budgets : [],
    piggyBanks: Array.isArray(raw.piggyBanks) ? raw.piggyBanks : [],
    habits: Array.isArray(raw.habits) ? raw.habits : [],
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    projects: Array.isArray(raw.projects) ? raw.projects : [],
    moods: Array.isArray(raw.moods) ? raw.moods : [],
    profile: { ...base.profile, ...(raw.profile || {}) },
    settings: { ...base.settings, ...(raw.settings || {}) },
  };
}

export function loadAccountState(accountId: string, includeDemoOnCreate = false): AppState {
  const key = accountId ? `myLiFEOS-data-${accountId}` : STORAGE_KEY;
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<AppState>;
      return mergeWithDefaults(parsed);
    }
  } catch {
    // fall through
  }
  return createSeedState(includeDemoOnCreate);
}

export function saveAccountState(accountId: string, state: AppState): { ok: boolean; error?: string } {
  const key = accountId ? `myLiFEOS-data-${accountId}` : STORAGE_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    const message = err instanceof DOMException && err.name === 'QuotaExceededError'
      ? 'Penyimpanan lokal penuh. Ekspor backup JSON lalu hapus foto atau data lama.'
      : 'Gagal menyimpan data ke penyimpanan lokal.';
    return { ok: false, error: message };
  }
}

export function loadAppState(): AppState {
  return loadAccountState('', true);
}

export function saveAppState(state: AppState): { ok: boolean; error?: string } {
  return saveAccountState('', state);
}

export function detectLegacyV1(): boolean {
  try {
    return Boolean(localStorage.getItem(LEGACY_V1_KEY));
  } catch {
    return false;
  }
}

interface LegacyV1Shape {
  profile?: { name?: string; birth?: string; gender?: string; email?: string; city?: string; school?: string; class?: string; bio?: string };
  tasks?: { id?: number; title?: string; type?: string; mode?: string; done?: boolean; date?: string }[];
  notes?: { id?: number; title?: string; date?: string; body?: string }[];
  jars?: { id?: number; title?: string; entries?: { id?: number; body?: string; date?: string }[] }[];
  money?: { id?: number; title?: string; amount?: number; type?: string; date?: string }[];
  savings?: { id?: number; title?: string; target?: number; amount?: number }[];
  skills?: { id?: number; title?: string }[];
  habits?: { id?: number; title?: string; days?: string[] }[];
  goals?: { id?: number; title?: string; progress?: number }[];
  projects?: { id?: number; title?: string; body?: string }[];
  sessions?: { mode?: string; start?: number; end?: number }[];
}

export function migrateLegacyV1IntoState(current: AppState): { state: AppState; count: number } | null {
  try {
    const raw = localStorage.getItem(LEGACY_V1_KEY);
    if (!raw) return null;
    const old = JSON.parse(raw) as LegacyV1Shape;
    let count = 0;

    const mappedTasks: TaskItem[] = (old.tasks || [])
      .filter((t) => t.title)
      .map((t) => {
        count++;
        const typeMap: Record<string, TaskItem['type']> = {
          Harian: 'Daily',
          Mingguan: 'Weekly',
          Permanen: 'Permanent',
          Sementara: 'Temporary',
        };
        return {
          id: uid('v1_task'),
          title: String(t.title),
          type: typeMap[t.type || ''] || 'Temporary',
          modeId: current.allocations.find((a) => a.name.toLowerCase().includes(String(t.mode || '').toLowerCase()))?.id || 'skill',
          priority: 'Medium',
          deadline: t.date || '',
          reminderTime: '',
          description: 'Dimigrasi dari myLiFEOS 1.0.0',
          subtasks: [],
          done: Boolean(t.done),
          archived: false,
          completionHistory: [],
          createdAt: Date.now(),
        };
      });

    const mappedNotes: JournalNote[] = (old.notes || [])
      .filter((n) => n.title || n.body)
      .map((n) => {
        count++;
        return {
          id: uid('v1_note'),
          title: String(n.title || 'Catatan v1'),
          date: n.date || todayISO(),
          time: '00:00',
          body: String(n.body || ''),
          checklist: [],
          category: 'Harian',
          tags: ['v1'],
          favorite: false,
          archived: false,
          photoIds: [],
          updatedAt: Date.now(),
          createdAt: Date.now(),
        };
      });

    const mappedJars: MemoryJar[] = (old.jars || [])
      .filter((j) => j.title)
      .map((j) => {
        count++;
        return {
          id: uid('v1_jar'),
          name: String(j.title),
          description: 'Dimigrasi dari myLiFEOS 1.0.0',
          color: '#0d7c80',
          icon: 'heart',
          entries: (j.entries || []).map((e) => ({
            id: uid('v1_je'),
            title: 'Kenangan',
            body: String(e.body || ''),
            date: e.date || todayISO(),
            createdAt: Date.now(),
          })),
          createdAt: Date.now(),
        };
      });

    const mappedTx: MoneyTransaction[] = (old.money || [])
      .filter((m) => Number(m.amount) > 0)
      .map((m) => {
        count++;
        return {
          id: uid('v1_tx'),
          type: m.type === 'Masuk' ? 'income' : 'expense',
          title: String(m.title || 'Transaksi v1'),
          amount: Number(m.amount),
          category: 'Lainnya',
          date: m.date || todayISO(),
          note: 'Dimigrasi dari myLiFEOS 1.0.0',
          recurring: 'none',
          createdAt: Date.now(),
        };
      });

    const mappedPiggy: PiggyBank[] = (old.savings || [])
      .filter((s) => s.title)
      .map((s) => {
        count++;
        return {
          id: uid('v1_pg'),
          name: String(s.title),
          targetAmount: Math.max(1, Number(s.target) || 100000),
          currentAmount: Math.max(0, Number(s.amount) || 0),
          targetDate: '',
          color: '#0d7c80',
          description: 'Dimigrasi dari myLiFEOS 1.0.0',
          history: [],
          createdAt: Date.now(),
        };
      });

    const next: AppState = {
      ...current,
      tasks: [...current.tasks, ...mappedTasks],
      notes: [...current.notes, ...mappedNotes],
      jars: [...current.jars, ...mappedJars],
      transactions: [...current.transactions, ...mappedTx],
      piggyBanks: [...current.piggyBanks, ...mappedPiggy],
      profile: {
        ...current.profile,
        fullName: current.profile.fullName || old.profile?.name || '',
        birthDate: current.profile.birthDate || old.profile?.birth || '',
        gender: current.profile.gender || old.profile?.gender || '',
        email: current.profile.email || old.profile?.email || '',
        city: current.profile.city || old.profile?.city || '',
        school: current.profile.school || old.profile?.school || '',
        className: current.profile.className || old.profile?.class || '',
        bio: current.profile.bio || old.profile?.bio || '',
      },
    };
    return { state: next, count };
  } catch {
    return null;
  }
}

export function stripAllDemoData(state: AppState): AppState {
  return {
    ...state,
    sessions: state.sessions.filter((s) => !s.isDemo),
    tasks: state.tasks.filter((t) => !t.isDemo),
    notes: state.notes.filter((n) => !n.isDemo),
    jars: state.jars.map((j) => ({
      ...j,
      entries: j.entries.filter((e) => !e.isDemo),
    })),
    skills: state.skills.filter((s) => !s.isDemo),
    transactions: state.transactions.filter((t) => !t.isDemo),
    piggyBanks: state.piggyBanks.filter((p) => !p.isDemo),
    habits: state.habits.filter((h) => !h.isDemo),
    goals: state.goals.filter((g) => !g.isDemo),
    projects: state.projects.filter((p) => !p.isDemo),
    moods: state.moods.filter((m) => !m.isDemo),
    settings: { ...state.settings, demoDeleted: true },
  };
}

export function countDemoItems(state: AppState): number {
  let total = 0;
  total += state.sessions.filter((x) => x.isDemo).length;
  total += state.tasks.filter((x) => x.isDemo).length;
  total += state.notes.filter((x) => x.isDemo).length;
  total += state.jars.reduce((acc, j) => acc + j.entries.filter((e) => e.isDemo).length, 0);
  total += state.skills.filter((x) => x.isDemo).length;
  total += state.transactions.filter((x) => x.isDemo).length;
  total += state.piggyBanks.filter((x) => x.isDemo).length;
  total += state.habits.filter((x) => x.isDemo).length;
  total += state.goals.filter((x) => x.isDemo).length;
  total += state.projects.filter((x) => x.isDemo).length;
  total += state.moods.filter((x) => x.isDemo).length;
  return total;
}

export function validateBackupPayload(payload: unknown): AppState | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  const data = (obj.state && typeof obj.state === 'object' ? obj.state : obj) as Partial<AppState>;
  if (!Array.isArray(data.allocations) || !Array.isArray(data.tasks) || !Array.isArray(data.notes)) {
    return null;
  }
  const totalHours = data.allocations.reduce((sum, a) => sum + (Number(a.hours) || 0), 0);
  if (totalHours > 24.05) return null;
  return mergeWithDefaults(data);
}

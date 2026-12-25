import { useMemo, useState } from 'react';
import { Check, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import {
  BackHeader,
  Button,
  Card,
  DemoLabel,
  EmptyState,
  Field,
  Input,
  Modal,
  ProgressBar,
  Select,
  Textarea,
} from '../components/UI';
import { CATEGORY_COLORS, MOOD_LABELS } from '../data/defaults';
import type { AppState, GoalItem, HabitItem, MoodEntry, ProjectItem } from '../types';
import { dateToISO, formatCurrency, formatDateID, formatDurationShort, MS_DAY, nowTimeHHMM, sessionNetMs, todayISO, uid } from '../utils/time';

/* ==================== HABITS ==================== */
export function HabitsPage({
  state,
  onBack,
  onAddHabit,
  onToggleHabitDay,
  onDeleteHabit,
  onToast,
}: {
  state: AppState;
  onBack: () => void;
  onAddHabit: (h: HabitItem) => void;
  onToggleHabitDay: (id: string, date: string) => void;
  onDeleteHabit: (id: string) => void;
  onToast: (m: string) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Belajar');
  const [target, setTarget] = useState('5');
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [note, setNote] = useState('');

  const last7Days = useMemo(() => {
    const res: { iso: string; label: string; dayNum: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * MS_DAY);
      res.push({
        iso: dateToISO(d),
        label: d.toLocaleDateString('id-ID', { weekday: 'narrow' }),
        dayNum: String(d.getDate()),
      });
    }
    return res;
  }, []);

  return (
    <div className="space-y-5">
      <BackHeader
        title="Habit Tracker"
        subtitle="Bangun konsistensi tanpa menghukum hari yang terlewat"
        onBack={onBack}
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Kebiasaan
          </Button>
        }
      />

      {state.habits.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada kebiasaan" description="Mulai dari 1 kebiasaan kecil yang realistis." />
        </Card>
      ) : (
        <div className="space-y-4">
          {state.habits.map((h) => {
            const doneThisWeek = last7Days.filter((d) => h.completedDates.includes(d.iso)).length;
            return (
              <Card key={h.id} className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#6c808c]">
                      {h.category} · Target {h.targetPerWeek}x/minggu · {doneThisWeek}/7 hari ini
                      {h.isDemo ? (
                        <>
                          {' '}
                          · <DemoLabel />
                        </>
                      ) : null}
                    </p>
                    <h3 className="font-display text-lg font-bold mt-0.5">{h.name}</h3>
                    {h.note && <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-0.5">{h.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteHabit(h.id);
                      onToast('Kebiasaan dihapus.');
                    }}
                    className="p-2 text-[#6c808c] hover:text-[#9b2c2c]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {last7Days.map((d) => {
                    const checked = h.completedDates.includes(d.iso);
                    return (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => onToggleHabitDay(h.id, d.iso)}
                        className={`flex flex-col items-center justify-center py-2.5 min-h-[56px] rounded-xl border text-xs transition-all ${
                          checked
                            ? 'text-white border-transparent'
                            : 'bg-[#f4f7f9] dark:bg-[#0f1920] border-transparent text-[#526673] dark:text-[#9fb2be]'
                        }`}
                        style={checked ? { backgroundColor: h.color } : undefined}
                      >
                        <span className="opacity-80">{d.label}</span>
                        <span className="font-semibold tabular-nums mt-0.5">{checked ? <Check className="w-3.5 h-3.5" /> : d.dayNum}</span>
                      </button>
                    );
                  })}
                </div>
                <ProgressBar value={doneThisWeek} max={h.targetPerWeek} color={h.color} height="h-1.5" />
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Kebiasaan">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onAddHabit({
              id: uid('habit'),
              name: name.trim(),
              category,
              targetPerWeek: Math.max(1, Math.min(7, Number(target) || 5)),
              color,
              note,
              completedDates: [],
              createdAt: Date.now(),
            });
            setName('');
            setNote('');
            setModalOpen(false);
            onToast('Kebiasaan ditambahkan.');
          }}
        >
          <Field label="Nama kebiasaan">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Minum air 2L" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori">
              <Input value={category} onChange={(e) => setCategory(e.target.value)} />
            </Field>
            <Field label="Target hari/minggu">
              <Input type="number" min={1} max={7} value={target} onChange={(e) => setTarget(e.target.value)} />
            </Field>
          </div>
          <Field label="Catatan">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Pemicu atau waktu pelaksanaan" />
          </Field>
          <Field label="Warna">
            <div className="flex gap-2">
              {CATEGORY_COLORS.slice(0, 6).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full border-2 ${color === c ? 'border-[#14232c] dark:border-white' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ==================== GOALS ==================== */
export function GoalsPage({
  state,
  onBack,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onToast,
}: {
  state: AppState;
  onBack: () => void;
  onAddGoal: (g: GoalItem) => void;
  onUpdateGoal: (g: GoalItem) => void;
  onDeleteGoal: (id: string) => void;
  onToast: (m: string) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalItem['category']>('Personal');
  const [timeframe, setTimeframe] = useState<GoalItem['timeframe']>('Monthly');
  const [deadline, setDeadline] = useState('');
  const [desc, setDesc] = useState('');
  const [msInputs, setMsInputs] = useState<Record<string, string>>({});

  return (
    <div className="space-y-5">
      <BackHeader
        title="Goal Center"
        subtitle="Tujuan pribadi, akademik, finansial, dan skill dengan milestone"
        onBack={onBack}
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Tujuan Baru
          </Button>
        }
      />

      {state.goals.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada tujuan" description="Tetapkan sasaran mingguan, bulanan, tahunan, atau 5 tahun." />
        </Card>
      ) : (
        <div className="space-y-4">
          {state.goals.map((g) => {
            const pct =
              g.milestones.length > 0
                ? Math.round((g.milestones.filter((m) => m.done).length / g.milestones.length) * 100)
                : g.manualProgress;
            return (
              <Card key={g.id} className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#6c808c]">
                      {g.category} · {g.timeframe}
                      {g.deadline ? ` · Target ${formatDateID(g.deadline)}` : ''}
                      {g.isDemo ? (
                        <>
                          {' '}
                          · <DemoLabel />
                        </>
                      ) : null}
                    </p>
                    <h3 className="font-display text-lg font-bold mt-0.5">{g.title}</h3>
                    {g.description && <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-1">{g.description}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-display text-lg font-bold tabular-nums text-[var(--accent)]">{pct}%</span>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteGoal(g.id);
                        onToast('Tujuan dihapus.');
                      }}
                      className="p-2 text-[#6c808c] hover:text-[#9b2c2c]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <ProgressBar value={pct} max={100} />

                <div className="space-y-1.5">
                  {g.milestones.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onUpdateGoal({
                          ...g,
                          milestones: g.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)),
                        })
                      }
                      className="flex items-center gap-2 text-sm w-full text-left py-1"
                    >
                      {m.done ? (
                        <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#94a8b3] shrink-0" />
                      )}
                      <span className={m.done ? 'line-through text-[#6c808c]' : ''}>{m.title}</span>
                    </button>
                  ))}
                  <form
                    className="flex gap-2 pt-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = (msInputs[g.id] || '').trim();
                      if (!val) return;
                      onUpdateGoal({ ...g, milestones: [...g.milestones, { id: uid('gm'), title: val, done: false }] });
                      setMsInputs((prev) => ({ ...prev, [g.id]: '' }));
                    }}
                  >
                    <Input
                      value={msInputs[g.id] || ''}
                      onChange={(e) => setMsInputs((prev) => ({ ...prev, [g.id]: e.target.value }))}
                      placeholder="Tambah milestone..."
                      className="!min-h-[38px] !py-1.5 !text-xs"
                    />
                    <Button type="submit" size="sm" variant="secondary">
                      Tambah
                    </Button>
                  </form>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Tujuan Baru">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            onAddGoal({
              id: uid('goal'),
              title: title.trim(),
              category,
              timeframe,
              deadline,
              description: desc,
              milestones: [],
              manualProgress: 0,
              createdAt: Date.now(),
            });
            setTitle('');
            setDesc('');
            setModalOpen(false);
            onToast('Tujuan ditambahkan.');
          }}
        >
          <Field label="Judul tujuan">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori">
              <Select value={category} onChange={(e) => setCategory(e.target.value as GoalItem['category'])}>
                <option value="Personal">Personal</option>
                <option value="Academic">Academic</option>
                <option value="Financial">Financial</option>
                <option value="Skill">Skill</option>
              </Select>
            </Field>
            <Field label="Periode">
              <Select value={timeframe} onChange={(e) => setTimeframe(e.target.value as GoalItem['timeframe'])}>
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
                <option value="Yearly">Yearly</option>
                <option value="5-Year">5-Year</option>
              </Select>
            </Field>
          </div>
          <Field label="Target tanggal">
            <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </Field>
          <Field label="Deskripsi">
            <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ==================== PROJECTS ==================== */
export function ProjectsPage({
  state,
  onBack,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onToast,
}: {
  state: AppState;
  onBack: () => void;
  onAddProject: (p: ProjectItem) => void;
  onUpdateProject: (p: ProjectItem) => void;
  onDeleteProject: (id: string) => void;
  onToast: (m: string) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [deadline, setDeadline] = useState('');
  const [docInputs, setDocInputs] = useState<Record<string, { title: string; content: string }>>({});

  return (
    <div className="space-y-5">
      <BackHeader
        title="Project Center"
        subtitle="Kelola proyek beserta tugas terkait, catatan, dan dokumen ringkas"
        onBack={onBack}
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Proyek Baru
          </Button>
        }
      />

      {state.projects.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada proyek" description="Buat proyek untuk mengelompokkan tugas, deadline, dan catatan." />
        </Card>
      ) : (
        <div className="space-y-4">
          {state.projects.map((p) => {
            const linkedTasks = state.tasks.filter((t) => t.projectId === p.id);
            const trackedMs = state.sessions
              .filter((s) => s.projectId === p.id)
              .reduce((sum, s) => sum + sessionNetMs(s), 0);
            const docDraft = docInputs[p.id] || { title: '', content: '' };
            return (
              <Card key={p.id} className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#6c808c]">
                      {p.status}
                      {p.deadline ? ` · Deadline ${formatDateID(p.deadline)}` : ''}
                      {trackedMs > 0 ? ` · ${formatDurationShort(trackedMs)}` : ''}
                      {p.isDemo ? (
                        <>
                          {' '}
                          · <DemoLabel />
                        </>
                      ) : null}
                    </p>
                    <h3 className="font-display text-lg font-bold mt-0.5">{p.title}</h3>
                    {p.description && <p className="text-sm text-[#526673] dark:text-[#9fb2be] mt-1">{p.description}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Select
                      value={p.status}
                      onChange={(e) => onUpdateProject({ ...p, status: e.target.value as ProjectItem['status'] })}
                      className="!w-auto !min-h-[34px] !py-1 !text-xs"
                    >
                      <option value="Active">Active</option>
                      <option value="Paused">Paused</option>
                      <option value="Completed">Completed</option>
                    </Select>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProject(p.id);
                        onToast('Proyek dihapus.');
                      }}
                      className="p-2 text-[#6c808c] hover:text-[#9b2c2c]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {linkedTasks.length > 0 && (
                  <p className="text-xs text-[#526673] dark:text-[#9fb2be]">
                    {linkedTasks.filter((t) => t.done).length}/{linkedTasks.length} tugas terkait selesai
                  </p>
                )}

                <div className="space-y-2 pt-3 border-t border-[#14232c]/[0.06] dark:border-white/[0.07]">
                  <p className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">Dokumen & Catatan Proyek</p>
                  {p.docs.map((doc) => (
                    <div key={doc.id} className="p-3 rounded-xl bg-[#f4f7f9] dark:bg-[#0f1920] flex justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-[#14232c] dark:text-[#e8eef2]">{doc.title}</p>
                        <p className="text-[#526673] dark:text-[#9fb2be] mt-0.5">{doc.content}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpdateProject({ ...p, docs: p.docs.filter((d) => d.id !== doc.id) })}
                        className="text-[#9b2c2c] shrink-0"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                  <form
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!docDraft.title.trim()) return;
                      onUpdateProject({
                        ...p,
                        docs: [
                          ...p.docs,
                          { id: uid('doc'), title: docDraft.title.trim(), content: docDraft.content.trim(), addedAt: todayISO() },
                        ],
                      });
                      setDocInputs((prev) => ({ ...prev, [p.id]: { title: '', content: '' } }));
                    }}
                  >
                    <Input
                      className="sm:col-span-4 !min-h-[38px] !py-1.5 !text-xs"
                      placeholder="Judul dokumen"
                      value={docDraft.title}
                      onChange={(e) => setDocInputs((prev) => ({ ...prev, [p.id]: { ...docDraft, title: e.target.value } }))}
                    />
                    <Input
                      className="sm:col-span-6 !min-h-[38px] !py-1.5 !text-xs"
                      placeholder="Ringkasan atau tautan"
                      value={docDraft.content}
                      onChange={(e) => setDocInputs((prev) => ({ ...prev, [p.id]: { ...docDraft, content: e.target.value } }))}
                    />
                    <Button type="submit" size="sm" variant="secondary" className="sm:col-span-2">
                      Tambah
                    </Button>
                  </form>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Proyek Baru">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            onAddProject({
              id: uid('proj'),
              title: title.trim(),
              description: desc,
              status: 'Active',
              deadline,
              notes: '',
              docs: [],
              createdAt: Date.now(),
            });
            setTitle('');
            setDesc('');
            setModalOpen(false);
            onToast('Proyek dibuat.');
          }}
        >
          <Field label="Nama proyek">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </Field>
          <Field label="Deadline">
            <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </Field>
          <Field label="Deskripsi">
            <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ==================== MOOD & ENERGY ==================== */
export function MoodPage({
  state,
  onBack,
  onAddMood,
  onDeleteMood,
  onToast,
}: {
  state: AppState;
  onBack: () => void;
  onAddMood: (m: MoodEntry) => void;
  onDeleteMood: (id: string) => void;
  onToast: (m: string) => void;
}) {
  const [mood, setMood] = useState(4);
  const [energy, setEnergy] = useState(3);
  const [focus, setFocus] = useState(3);
  const [sleepQuality, setSleepQuality] = useState(4);
  const [note, setNote] = useState('');

  const scaleBtn = (val: number, current: number, setter: (v: number) => void) => (
    <button
      key={val}
      type="button"
      onClick={() => setter(val)}
      className={`flex-1 min-h-[42px] rounded-xl text-sm font-semibold tabular-nums transition-colors ${
        current === val
          ? 'bg-[var(--accent)] text-white'
          : 'bg-[#f4f7f9] dark:bg-[#0f1920] text-[#526673] dark:text-[#9fb2be]'
      }`}
    >
      {val}
    </button>
  );

  return (
    <div className="space-y-5">
      <BackHeader
        title="Mood & Energy"
        subtitle="Pencatatan opsional suasana hati, energi, fokus, dan kualitas tidur"
        onBack={onBack}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-5">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              onAddMood({
                id: uid('mood'),
                date: todayISO(),
                time: nowTimeHHMM(),
                mood,
                energy,
                focus,
                sleepQuality,
                note,
                createdAt: Date.now(),
              });
              setNote('');
              onToast('Catatan mood disimpan.');
            }}
          >
            <Field label="Suasana hati" hint={MOOD_LABELS[mood - 1]}>
              <div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => scaleBtn(n, mood, setMood))}</div>
            </Field>
            <Field label="Energi" hint={`${energy}/5`}>
              <div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => scaleBtn(n, energy, setEnergy))}</div>
            </Field>
            <Field label="Fokus" hint={`${focus}/5`}>
              <div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => scaleBtn(n, focus, setFocus))}</div>
            </Field>
            <Field label="Kualitas tidur" hint={`${sleepQuality}/5`}>
              <div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => scaleBtn(n, sleepQuality, setSleepQuality))}</div>
            </Field>
            <Field label="Catatan (opsional)">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Apa yang mempengaruhi kondisimu hari ini?" />
            </Field>
            <Button type="submit" className="w-full">
              Simpan Catatan
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7 space-y-3">
          <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2]">Riwayat Mood & Energi</h3>
          {state.moods.length === 0 ? (
            <EmptyState title="Belum ada catatan" description="Catat kondisi tubuh dan pikiran secara opsional kapan pun kamu mau." />
          ) : (
            <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
              {[...state.moods].sort((a, b) => b.createdAt - a.createdAt).map((m) => (
                <div key={m.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs text-[#6c808c]">
                      {formatDateID(m.date)} · {m.time}
                      {m.isDemo ? (
                        <>
                          {' '}
                          · <DemoLabel />
                        </>
                      ) : null}
                    </p>
                    <p className="text-sm font-semibold tabular-nums">
                      Mood {m.mood}/5 ({MOOD_LABELS[m.mood - 1]}) · Energi {m.energy}/5 · Fokus {m.focus}/5 · Tidur {m.sleepQuality}/5
                    </p>
                    {m.note && <p className="text-xs text-[#526673] dark:text-[#9fb2be]">{m.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteMood(m.id)}
                    className="p-2 text-[#6c808c] hover:text-[#9b2c2c]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ==================== UNIFIED LIFE CALENDAR ==================== */
export function CalendarPage({ state, onBack }: { state: AppState; onBack: () => void }) {
  const [date, setDate] = useState(todayISO());

  const tasks = state.tasks.filter((t) => t.deadline === date || t.completionHistory.some((h) => h.date === date));
  const notes = state.notes.filter((n) => n.date === date);
  const sessions = state.sessions.filter((s) => dateToISO(new Date(s.start)) === date);
  const txs = state.transactions.filter((t) => t.date === date);
  const habits = state.habits.filter((h) => h.completedDates.includes(date));
  const memories = state.jars.flatMap((j) =>
    j.entries.filter((e) => e.date === date).map((e) => ({ jarName: j.name, entry: e }))
  );

  return (
    <div className="space-y-5">
      <BackHeader
        title="Life Calendar"
        subtitle="Kalender terpadu: tugas, jurnal, aktivitas, keuangan, kebiasaan, dan kenangan"
        onBack={onBack}
      />

      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#6c808c]">Tanggal terpilih</p>
          <h2 className="font-display text-xl font-bold">{formatDateID(date)}</h2>
        </div>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="sm:w-56" />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <h3 className="font-display font-bold mb-2">Aktivitas ({sessions.length})</h3>
          {sessions.length === 0 ? (
            <p className="text-xs text-[#6c808c]">Tidak ada sesi tercatat.</p>
          ) : (
            <div className="space-y-1.5 text-sm">
              {sessions.map((s) => (
                <div key={s.id} className="flex justify-between">
                  <span>{s.modeName}</span>
                  <span className="tabular-nums text-[var(--accent)]">{formatDurationShort(sessionNetMs(s))}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <h3 className="font-display font-bold mb-2">Tugas ({tasks.length})</h3>
          {tasks.length === 0 ? (
            <p className="text-xs text-[#6c808c]">Tidak ada tugas pada tanggal ini.</p>
          ) : (
            <div className="space-y-1.5 text-sm">
              {tasks.map((t) => (
                <p key={t.id}>
                  {t.done ? '✓ ' : '• '}
                  {t.title}
                </p>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <h3 className="font-display font-bold mb-2">Jurnal ({notes.length})</h3>
          {notes.length === 0 ? (
            <p className="text-xs text-[#6c808c]">Tidak ada catatan jurnal.</p>
          ) : (
            notes.map((n) => (
              <p key={n.id} className="text-sm font-medium">{n.title}</p>
            ))
          )}
        </Card>
        <Card>
          <h3 className="font-display font-bold mb-2">Transaksi ({txs.length})</h3>
          {txs.length === 0 ? (
            <p className="text-xs text-[#6c808c]">Tidak ada transaksi.</p>
          ) : (
            <div className="space-y-1.5 text-sm">
              {txs.map((t) => (
                <div key={t.id} className="flex justify-between">
                  <span>{t.title}</span>
                  <span className="tabular-nums">{formatCurrency(t.amount, state.settings.currencySymbol)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <h3 className="font-display font-bold mb-2">Kebiasaan Selesai ({habits.length})</h3>
          {habits.length === 0 ? (
            <p className="text-xs text-[#6c808c]">Belum ada kebiasaan ditandai.</p>
          ) : (
            habits.map((h) => <p key={h.id} className="text-sm">✓ {h.name}</p>)
          )}
        </Card>
        <Card>
          <h3 className="font-display font-bold mb-2">Kenangan & Toples ({memories.length})</h3>
          {memories.length === 0 ? (
            <p className="text-xs text-[#6c808c]">Tidak ada kenangan tersimpan.</p>
          ) : (
            memories.map((m) => (
              <p key={m.entry.id} className="text-sm">
                {m.jarName}: {m.entry.title}
              </p>
            ))
          )}
        </Card>
      </div>
    </div>
  );
}

/* ==================== UNIFIED LIFE TIMELINE ==================== */
export function TimelinePage({ state, onBack }: { state: AppState; onBack: () => void }) {
  const items = useMemo(() => {
    const all: { id: string; ts: number; date: string; kind: string; title: string; detail: string }[] = [];
    for (const s of state.sessions) {
      all.push({
        id: s.id,
        ts: s.start,
        date: dateToISO(new Date(s.start)),
        kind: 'Aktivitas',
        title: `${s.modeName} · ${formatDurationShort(sessionNetMs(s))}`,
        detail: s.note || 'Sesi tercatat',
      });
    }
    for (const n of state.notes) {
      all.push({
        id: n.id,
        ts: n.createdAt,
        date: n.date,
        kind: 'Jurnal',
        title: n.title,
        detail: n.body.slice(0, 120),
      });
    }
    for (const j of state.jars) {
      for (const e of j.entries) {
        if (!e.unlockDate || e.unlockDate <= todayISO()) {
          all.push({
            id: e.id,
            ts: e.createdAt,
            date: e.date,
            kind: j.name,
            title: e.title,
            detail: e.body.slice(0, 120),
          });
        }
      }
    }
    for (const g of state.goals) {
      for (const m of g.milestones) {
        if (m.done) {
          all.push({
            id: m.id,
            ts: g.createdAt,
            date: todayISO(),
            kind: 'Pencapaian',
            title: m.title,
            detail: `Tujuan: ${g.title}`,
          });
        }
      }
    }
    return all.sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts);
  }, [state]);

  return (
    <div className="space-y-5">
      <BackHeader
        title="Life Timeline"
        subtitle="Garis waktu seluruh aktivitas, jurnal, kenangan, dan pencapaian"
        onBack={onBack}
      />

      <Card>
        {items.length === 0 ? (
          <EmptyState title="Timeline masih kosong" description="Mulai catat aktivitas, jurnal, atau kenangan untuk melihat alur hidupmu." />
        ) : (
          <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
            {items.slice(0, 60).map((it) => (
              <div key={it.id} className="py-3.5 space-y-1">
                <p className="text-xs text-[#6c808c]">
                  {formatDateID(it.date)} · {it.kind}
                </p>
                <p className="font-display font-semibold text-sm text-[#14232c] dark:text-[#e8eef2]">
                  {it.title}
                </p>
                {it.detail && <p className="text-xs text-[#526673] dark:text-[#9fb2be] line-clamp-2">{it.detail}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Circle,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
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
  Select,
  Textarea,
} from '../components/UI';
import type { AppState, SubTask, TaskItem, TaskPriority, TaskType } from '../types';
import { formatDateID, todayISO, uid } from '../utils/time';

const TASK_TYPES: TaskType[] = [
  'Permanent',
  'Temporary',
  'Daily',
  'Weekly',
  'Monthly',
  'Scheduled',
  'Project',
];

const PRIORITIES: TaskPriority[] = ['High', 'Medium', 'Low'];

interface TasksPageProps {
  state: AppState;
  onBack?: () => void;
  onAddTask: (task: TaskItem) => void;
  onUpdateTask: (task: TaskItem) => void;
  onDeleteTask: (id: string) => void;
  onToggleTask: (id: string) => void;
  onToggleSubtask: (taskId: string, subId: string) => void;
  onToast: (msg: string) => void;
}

export function TasksPage({
  state,
  onBack,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onToggleTask,
  onToggleSubtask,
  onToast,
}: TasksPageProps) {
  const [search, setSearch] = useState('');
  const [viewFilter, setViewFilter] = useState<'active' | 'done' | 'archived'>('active');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'priority' | 'deadline'>('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);
  const [historyTask, setHistoryTask] = useState<TaskItem | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [type, setType] = useState<TaskType>('Temporary');
  const [modeId, setModeId] = useState<string>(state.allocations[0]?.id || 'skill');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [deadline, setDeadline] = useState('');
  const [reminderTime, setReminderTime] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [subtasks, setSubtasks] = useState<SubTask[]>([]);
  const [newSubTitle, setNewSubTitle] = useState('');

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setType('Temporary');
    setModeId('skill');
    setPriority('Medium');
    setDeadline('');
    setReminderTime('');
    setDescription('');
    setProjectId('');
    setSubtasks([]);
    setNewSubTitle('');
    setModalOpen(true);
  };

  const openEdit = (t: TaskItem) => {
    setEditing(t);
    setTitle(t.title);
    setType(t.type);
    setModeId(t.modeId);
    setPriority(t.priority);
    setDeadline(t.deadline);
    setReminderTime(t.reminderTime);
    setDescription(t.description);
    setProjectId(t.projectId || '');
    setSubtasks(t.subtasks);
    setNewSubTitle('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      onUpdateTask({
        ...editing,
        title: title.trim(),
        type,
        modeId,
        priority,
        deadline,
        reminderTime,
        description,
        projectId: projectId || undefined,
        subtasks,
      });
      onToast('Tugas diperbarui.');
    } else {
      onAddTask({
        id: uid('task'),
        title: title.trim(),
        type,
        modeId,
        priority,
        deadline,
        reminderTime,
        description,
        projectId: projectId || undefined,
        subtasks,
        done: false,
        archived: false,
        lastRolloverStamp: todayISO(),
        completionHistory: [],
        createdAt: Date.now(),
      });
      onToast('Tugas ditambahkan.');
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const prioWeight: Record<TaskPriority, number> = { High: 0, Medium: 1, Low: 2 };
    return state.tasks
      .filter((t) => {
        if (viewFilter === 'archived') return t.archived;
        if (t.archived) return false;
        if (viewFilter === 'done') return t.done;
        return !t.done;
      })
      .filter((t) => typeFilter === 'all' || t.type === typeFilter)
      .filter((t) => modeFilter === 'all' || t.modeId === modeFilter)
      .filter((t) => {
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.type.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'priority') return prioWeight[a.priority] - prioWeight[b.priority];
        if (sortBy === 'deadline') {
          if (!a.deadline && !b.deadline) return 0;
          if (!a.deadline) return 1;
          if (!b.deadline) return -1;
          return a.deadline.localeCompare(b.deadline);
        }
        return b.createdAt - a.createdAt;
      });
  }, [state.tasks, search, viewFilter, typeFilter, modeFilter, sortBy]);

  return (
    <div className="space-y-5">
      <BackHeader
        title="Task Center"
        subtitle="Tugas permanen, harian, mingguan, bulanan, sementara, dan proyek"
        onBack={onBack}
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" />
            Tugas Baru
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <Card className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6c808c] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari tugas..."
              className="pl-10"
            />
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#e9eff2] dark:bg-[#1b2a35] gap-1 shrink-0">
            {(
              [
                { id: 'active', label: 'Aktif' },
                { id: 'done', label: 'Selesai' },
                { id: 'archived', label: 'Arsip' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewFilter(v.id)}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium whitespace-nowrap ${
                  viewFilter === v.id
                    ? 'bg-white dark:bg-[#142029] text-[#14232c] dark:text-[#e8eef2] shadow-sm'
                    : 'text-[#526673] dark:text-[#9fb2be]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">Semua jenis</option>
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
          <Select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
            <option value="all">Semua mode</option>
            {state.allocations.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'newest' | 'priority' | 'deadline')}>
            <option value="newest">Urut: Terbaru</option>
            <option value="priority">Urut: Prioritas</option>
            <option value="deadline">Urut: Deadline</option>
          </Select>
        </div>
      </Card>

      {/* Task List */}
      <Card>
        {filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada tugas di tampilan ini"
            description="Tambahkan tugas baru atau ubah filter pencarian di atas."
            action={
              <Button variant="secondary" onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Buat Tugas
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
            {filtered.map((task) => {
              const modeName = state.allocations.find((a) => a.id === task.modeId)?.name || 'Umum';
              const projName = task.projectId
                ? state.projects.find((p) => p.id === task.projectId)?.title
                : undefined;
              return (
                <div key={task.id} className="py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        aria-label={task.done ? 'Batalkan selesai' : 'Tandai selesai'}
                        className="mt-0.5 shrink-0 min-w-[28px] min-h-[28px] flex items-center justify-center"
                      >
                        {task.done ? (
                          <CheckCircle2 className="w-5 h-5 text-[var(--accent)]" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#94a8b3] hover:text-[var(--accent)]" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold ${
                            task.done ? 'line-through text-[#6c808c]' : 'text-[#14232c] dark:text-[#e8eef2]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-[#6c808c] mt-0.5">
                          {task.type} · {modeName} · Prioritas {task.priority}
                          {task.deadline ? ` · Deadline ${formatDateID(task.deadline)}` : ''}
                          {task.reminderTime ? ` · Pengingat ${task.reminderTime}` : ''}
                          {projName ? ` · Proyek: ${projName}` : ''}
                          {task.isDemo ? (
                            <>
                              {' '}
                              · <DemoLabel />
                            </>
                          ) : null}
                        </p>
                        {task.description && (
                          <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-1.5 leading-relaxed">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {task.completionHistory.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setHistoryTask(task)}
                          title="Riwayat penyelesaian"
                          className="p-2 rounded-lg text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                        >
                          <History className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(task)}
                        title="Edit tugas"
                        className="p-2 rounded-lg text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateTask({ ...task, archived: !task.archived });
                          onToast(task.archived ? 'Tugas dipulihkan dari arsip.' : 'Tugas diarsipkan.');
                        }}
                        title={task.archived ? 'Pulihkan' : 'Arsipkan'}
                        className="p-2 rounded-lg text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(task)}
                        title="Hapus tugas"
                        className="p-2 rounded-lg text-[#6c808c] hover:text-[#9b2c2c]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Subtasks */}
                  {task.subtasks.length > 0 && (
                    <div className="pl-10 space-y-1.5">
                      {task.subtasks.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onToggleSubtask(task.id, st.id)}
                          className="flex items-center gap-2 text-xs text-left hover:opacity-80"
                        >
                          {st.done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-[#94a8b3] shrink-0" />
                          )}
                          <span className={st.done ? 'line-through text-[#6c808c]' : 'text-[#3c505c] dark:text-[#b2c4cf]'}>
                            {st.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Tugas' : 'Tambah Tugas Baru'}
      >
        <form className="space-y-4" onSubmit={handleSave}>
          <Field label="Nama tugas">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Belajar kosakata 15 menit"
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Jenis tugas">
              <Select value={type} onChange={(e) => setType(e.target.value as TaskType)}>
                {TASK_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Prioritas">
              <Select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori / Activity Mode">
              <Select value={modeId} onChange={(e) => setModeId(e.target.value)}>
                {state.allocations.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Proyek (opsional)">
              <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">Tidak terhubung</option>
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Deadline (opsional)">
              <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </Field>
            <Field label="Pengingat jam (opsional)">
              <Input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
            </Field>
          </div>
          <Field label="Deskripsi">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detail atau catatan tugas..."
            />
          </Field>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">Subtask</span>
            <div className="flex gap-2">
              <Input
                value={newSubTitle}
                onChange={(e) => setNewSubTitle(e.target.value)}
                placeholder="Tambah langkah kecil..."
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (!newSubTitle.trim()) return;
                  setSubtasks((prev) => [...prev, { id: uid('st'), title: newSubTitle.trim(), done: false }]);
                  setNewSubTitle('');
                }}
              >
                Tambah
              </Button>
            </div>
            {subtasks.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {subtasks.map((st) => (
                  <div key={st.id} className="flex items-center justify-between gap-2 text-xs py-1 px-2.5 rounded-lg bg-[#f4f7f9] dark:bg-[#0f1920]">
                    <span className="truncate">{st.title}</span>
                    <button
                      type="button"
                      onClick={() => setSubtasks((prev) => prev.filter((x) => x.id !== st.id))}
                      className="text-[#9b2c2c]"
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">{editing ? 'Simpan Perubahan' : 'Simpan Tugas'}</Button>
          </div>
        </form>
      </Modal>

      {/* Completion History Modal */}
      <Modal
        open={Boolean(historyTask)}
        onClose={() => setHistoryTask(null)}
        title="Riwayat Penyelesaian"
        subtitle={historyTask?.title}
      >
        {historyTask && historyTask.completionHistory.length > 0 ? (
          <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
            {[...historyTask.completionHistory].reverse().map((rec, i) => (
              <div key={`${rec.date}-${i}`} className="py-2.5 flex justify-between text-sm">
                <span>{formatDateID(rec.date)}</span>
                <span className="text-[#6c808c] tabular-nums">
                  {new Date(rec.completedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#6c808c]">Belum ada riwayat penyelesaian.</p>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus tugas?"
        message={`Tugas "${deleteTarget?.title}" akan dihapus permanen beserta riwayat penyelesaiannya.`}
        confirmLabel="Hapus"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteTask(deleteTarget.id);
            onToast('Tugas dihapus.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

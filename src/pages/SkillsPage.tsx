import { useMemo, useState } from 'react';
import { CheckCircle2, Circle, ImagePlus, Pencil, Play, Plus, Trash2 } from 'lucide-react';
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
  PhotoThumb,
  ProgressBar,
  Textarea,
} from '../components/UI';
import { CATEGORY_COLORS } from '../data/defaults';
import type { AppState, SkillItem } from '../types';
import { compressImageFile, saveMedia } from '../utils/idb';
import { formatDateID, formatDurationShort, MS_DAY, sessionNetMs, todayISO, uid } from '../utils/time';

interface SkillsPageProps {
  state: AppState;
  onBack: () => void;
  onAddSkill: (skill: SkillItem) => void;
  onUpdateSkill: (skill: SkillItem) => void;
  onDeleteSkill: (id: string) => void;
  onStartLearning: (skill: SkillItem) => void;
  onToast: (msg: string) => void;
}

export function SkillsPage({
  state,
  onBack,
  onAddSkill,
  onUpdateSkill,
  onDeleteSkill,
  onStartLearning,
  onToast,
}: SkillsPageProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SkillItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SkillItem | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [dailyMin, setDailyMin] = useState('30');
  const [weeklyHrs, setWeeklyHrs] = useState('3.5');
  const [monthlyHrs, setMonthlyHrs] = useState('14');
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [notes, setNotes] = useState('');

  const [newMilestone, setNewMilestone] = useState('');
  const [proofTitle, setProofTitle] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [proofPhotoId, setProofPhotoId] = useState<string | undefined>(undefined);

  const skillSessionsMap = useMemo(() => {
    const map: Record<string, { totalMs: number; weekMs: number; monthMs: number; count: number }> = {};
    const now = Date.now();
    const weekAgo = now - 7 * MS_DAY;
    const monthAgo = now - 30 * MS_DAY;
    for (const s of state.sessions) {
      if (!s.skillId) continue;
      if (!map[s.skillId]) map[s.skillId] = { totalMs: 0, weekMs: 0, monthMs: 0, count: 0 };
      const net = sessionNetMs(s);
      map[s.skillId].totalMs += net;
      map[s.skillId].count += 1;
      if (s.end >= weekAgo) map[s.skillId].weekMs += net;
      if (s.end >= monthAgo) map[s.skillId].monthMs += net;
    }
    return map;
  }, [state.sessions]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setDailyMin('30');
    setWeeklyHrs('3.5');
    setMonthlyHrs('14');
    setColor(CATEGORY_COLORS[0]);
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (sk: SkillItem) => {
    setEditing(sk);
    setName(sk.name);
    setDescription(sk.description);
    setDailyMin(String(sk.dailyTargetMinutes));
    setWeeklyHrs(String(sk.weeklyTargetHours));
    setMonthlyHrs(String(sk.monthlyTargetHours));
    setColor(sk.color);
    setNotes(sk.notes);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editing) {
      onUpdateSkill({
        ...editing,
        name: name.trim(),
        description,
        dailyTargetMinutes: Math.max(5, Number(dailyMin) || 30),
        weeklyTargetHours: Math.max(0.5, Number(weeklyHrs) || 3.5),
        monthlyTargetHours: Math.max(1, Number(monthlyHrs) || 14),
        color,
        notes,
      });
      onToast('Skill diperbarui.');
    } else {
      onAddSkill({
        id: uid('skill'),
        name: name.trim(),
        description,
        dailyTargetMinutes: Math.max(5, Number(dailyMin) || 30),
        weeklyTargetHours: Math.max(0.5, Number(weeklyHrs) || 3.5),
        monthlyTargetHours: Math.max(1, Number(monthlyHrs) || 14),
        color,
        notes,
        roadmap: [],
        proofs: [],
        createdAt: Date.now(),
      });
      onToast('Skill baru ditambahkan.');
    }
    setModalOpen(false);
  };

  const selected = state.skills.find((s) => s.id === selectedId) || null;

  if (selected) {
    const stat = skillSessionsMap[selected.id] || { totalMs: 0, weekMs: 0, monthMs: 0, count: 0 };
    const history = state.sessions.filter((s) => s.skillId === selected.id).sort((a, b) => b.start - a.start);
    const doneMilestones = selected.roadmap.filter((r) => r.done).length;
    return (
      <div className="space-y-5">
        <BackHeader
          title={selected.name}
          subtitle={`Total ${formatDurationShort(stat.totalMs)} · ${stat.count} sesi belajar`}
          onBack={() => setSelectedId(null)}
          action={
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => openEdit(selected)}>
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </Button>
              <Button onClick={() => onStartLearning(selected)}>
                <Play className="w-4 h-4" />
                Mulai Belajar
              </Button>
            </div>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <p className="text-xs text-[#6c808c]">Total akumulasi</p>
            <p className="font-display text-2xl font-bold tabular-nums mt-1">{formatDurationShort(stat.totalMs)}</p>
          </Card>
          <Card className="space-y-2">
            <p className="text-xs text-[#6c808c]">7 hari terakhir</p>
            <p className="font-display text-xl font-bold tabular-nums">
              {formatDurationShort(stat.weekMs)} / {selected.weeklyTargetHours}j
            </p>
            <ProgressBar value={stat.weekMs} max={selected.weeklyTargetHours * 3600000} color={selected.color} />
          </Card>
          <Card className="space-y-2">
            <p className="text-xs text-[#6c808c]">30 hari terakhir</p>
            <p className="font-display text-xl font-bold tabular-nums">
              {formatDurationShort(stat.monthMs)} / {selected.monthlyTargetHours}j
            </p>
            <ProgressBar value={stat.monthMs} max={selected.monthlyTargetHours * 3600000} color={selected.color} />
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Roadmap & Milestones */}
          <Card className="space-y-4">
            <div>
              <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2]">
                Roadmap & Milestone ({doneMilestones}/{selected.roadmap.length})
              </h3>
              <p className="text-xs text-[#526673] dark:text-[#9fb2be]">{selected.description}</p>
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newMilestone.trim()) return;
                onUpdateSkill({
                  ...selected,
                  roadmap: [...selected.roadmap, { id: uid('rm'), title: newMilestone.trim(), done: false }],
                });
                setNewMilestone('');
              }}
            >
              <Input
                value={newMilestone}
                onChange={(e) => setNewMilestone(e.target.value)}
                placeholder="Tambah milestone baru..."
              />
              <Button type="submit" variant="secondary">
                Tambah
              </Button>
            </form>
            <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
              {selected.roadmap.map((rm) => (
                <div key={rm.id} className="py-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSkill({
                        ...selected,
                        roadmap: selected.roadmap.map((x) =>
                          x.id === rm.id ? { ...x, done: !x.done, completedDate: !x.done ? todayISO() : undefined } : x
                        ),
                      })
                    }
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    {rm.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#94a8b3] shrink-0" />
                    )}
                    <span className={`text-sm ${rm.done ? 'line-through text-[#6c808c]' : ''}`}>{rm.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSkill({ ...selected, roadmap: selected.roadmap.filter((x) => x.id !== rm.id) })
                    }
                    className="p-1.5 text-[#6c808c] hover:text-[#9b2c2c]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Card>

          {/* Proofs & Notes */}
          <Card className="space-y-4">
            <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2]">Bukti Hasil Belajar</h3>
            <form
              className="space-y-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!proofTitle.trim()) return;
                onUpdateSkill({
                  ...selected,
                  proofs: [
                    {
                      id: uid('pf'),
                      title: proofTitle.trim(),
                      note: proofNote.trim(),
                      date: todayISO(),
                      photoId: proofPhotoId,
                    },
                    ...selected.proofs,
                  ],
                });
                setProofTitle('');
                setProofNote('');
                setProofPhotoId(undefined);
                onToast('Bukti belajar disimpan.');
              }}
            >
              <Input
                value={proofTitle}
                onChange={(e) => setProofTitle(e.target.value)}
                placeholder="Judul karya / hasil latihan"
              />
              <Input
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                placeholder="Catatan singkat / tautan (opsional)"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-[#e9eff2] dark:bg-[#1b2a35] text-xs font-medium cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  {proofPhotoId ? 'Foto terpasang' : 'Lampiran foto'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const url = await compressImageFile(file, 1080, 0.78);
                        const id = uid('skill_pf');
                        if (await saveMedia(id, url)) setProofPhotoId(id);
                      } catch {
                        onToast('Gagal membaca foto.');
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                <Button type="submit" size="sm">
                  Simpan Bukti
                </Button>
              </div>
            </form>
            <div className="space-y-3">
              {selected.proofs.map((pf) => (
                <div key={pf.id} className="p-3 rounded-xl bg-[#f4f7f9] dark:bg-[#0f1920] space-y-2">
                  {pf.photoId && <PhotoThumb mediaKey={pf.photoId} alt={pf.title} className="w-full h-36 object-cover rounded-lg" />}
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{pf.title}</p>
                      <p className="text-xs text-[#6c808c]">
                        {formatDateID(pf.date)}
                        {pf.note ? ` · ${pf.note}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSkill({ ...selected, proofs: selected.proofs.filter((x) => x.id !== pf.id) })
                      }
                      className="text-[#6c808c] hover:text-[#9b2c2c] p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Session history */}
        <Card>
          <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2] mb-3">
            Riwayat Sesi {selected.name}
          </h3>
          {history.length === 0 ? (
            <p className="text-sm text-[#6c808c]">Belum ada sesi belajar tercatat untuk skill ini.</p>
          ) : (
            <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
              {history.map((s) => (
                <div key={s.id} className="py-2.5 flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{s.note || 'Sesi belajar'}</p>
                    <p className="text-xs text-[#6c808c]">
                      {new Date(s.start).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-[var(--accent)] shrink-0">
                    {formatDurationShort(sessionNetMs(s))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <BackHeader
        title="Skill Development"
        subtitle="Bangun kemampuan pribadi dengan target, roadmap, bukti karya, dan timer terintegrasi"
        onBack={onBack}
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" />
            Skill Baru
          </Button>
        }
      />

      {state.skills.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada skill"
            description="Tambahkan skill seperti English, Programming, Graphic Design, atau Public Speaking."
            action={<Button onClick={openCreate}>Tambah Skill</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {state.skills.map((sk) => {
            const stat = skillSessionsMap[sk.id] || { totalMs: 0, weekMs: 0, monthMs: 0, count: 0 };
            const doneRm = sk.roadmap.filter((r) => r.done).length;
            return (
              <Card key={sk.id} className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => setSelectedId(sk.id)} className="text-left min-w-0 flex-1">
                    <p className="text-xs text-[#6c808c]">
                      Target {sk.dailyTargetMinutes}m/hari · {sk.weeklyTargetHours}j/minggu
                      {sk.isDemo ? (
                        <>
                          {' '}
                          · <DemoLabel />
                        </>
                      ) : null}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#14232c] dark:text-[#e8eef2] mt-0.5 truncate">
                      {sk.name}
                    </h3>
                  </button>
                  <span
                    className="w-3 h-3 rounded-full shrink-0 mt-1.5"
                    style={{ backgroundColor: sk.color }}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs tabular-nums text-[#526673] dark:text-[#9fb2be]">
                    <span>7 hari: {formatDurationShort(stat.weekMs)}</span>
                    <span>Total: {formatDurationShort(stat.totalMs)}</span>
                  </div>
                  <ProgressBar value={stat.weekMs} max={sk.weeklyTargetHours * 3600000} color={sk.color} />
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#14232c]/[0.06] dark:border-white/[0.07]">
                  <span className="text-xs text-[#6c808c] tabular-nums">
                    {doneRm}/{sk.roadmap.length} milestone
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" onClick={() => onStartLearning(sk)}>
                      <Play className="w-3.5 h-3.5" />
                      Belajar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setSelectedId(sk.id)}>
                      Detail
                    </Button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(sk)}
                      className="p-2 rounded-lg text-[#6c808c] hover:text-[#9b2c2c]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Skill' : 'Tambah Skill Baru'}>
        <form className="space-y-4" onSubmit={handleSave}>
          <Field label="Nama skill">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Graphic Design" required />
          </Field>
          <Field label="Deskripsi">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Fokus utama belajar..." />
          </Field>
          <div className="grid grid-cols-3 gap-2.5">
            <Field label="Menit/hari">
              <Input type="number" min={5} value={dailyMin} onChange={(e) => setDailyMin(e.target.value)} />
            </Field>
            <Field label="Jam/minggu">
              <Input type="number" step={0.5} min={0.5} value={weeklyHrs} onChange={(e) => setWeeklyHrs(e.target.value)} />
            </Field>
            <Field label="Jam/bulan">
              <Input type="number" step={1} min={1} value={monthlyHrs} onChange={(e) => setMonthlyHrs(e.target.value)} />
            </Field>
          </div>
          <Field label="Catatan belajar">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Sumber belajar atau strategi..." />
          </Field>
          <Field label="Warna">
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.slice(0, 6).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full border-2 ${color === c ? 'border-[#14232c] dark:border-white scale-110' : 'border-transparent'}`}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus skill?"
        message={`Skill "${deleteTarget?.name}" akan dihapus dari daftar.`}
        confirmLabel="Hapus"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteSkill(deleteTarget.id);
            onToast('Skill dihapus.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

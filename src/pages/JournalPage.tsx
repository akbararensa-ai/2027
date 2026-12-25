import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Bold,
  Calendar,
  CheckCircle2,
  Circle,
  Grid,
  ImagePlus,
  Italic,
  List,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Underline,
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
  PhotoThumb,
  Select,
  Textarea,
} from '../components/UI';
import { JOURNAL_CATEGORIES } from '../data/defaults';
import type { AppState, JournalChecklistItem, JournalDraft, JournalNote } from '../types';
import { compressImageFile, deleteMedia, saveMedia } from '../utils/idb';
import { formatDateID, nowTimeHHMM, todayISO, uid } from '../utils/time';

interface JournalPageProps {
  state: AppState;
  onAddNote: (note: JournalNote) => void;
  onUpdateNote: (note: JournalNote) => void;
  onDeleteNote: (id: string) => void;
  onSaveDraft: (draft: JournalDraft | null) => void;
  onToast: (msg: string) => void;
}

export function JournalPage({
  state,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onSaveDraft,
  onToast,
}: JournalPageProps) {
  const [search, setSearch] = useState('');
  const [layout, setLayout] = useState<'list' | 'grid' | 'calendar'>('list');
  const [filterMode, setFilterMode] = useState<'all' | 'fav' | 'weekly' | 'archived'>('all');
  const [catFilter, setCatFilter] = useState('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<JournalNote | null>(null);
  const [viewing, setViewing] = useState<JournalNote | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JournalNote | null>(null);

  // Editor state
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState(nowTimeHHMM());
  const [body, setBody] = useState('');
  const [category, setCategory] = useState(JOURNAL_CATEGORIES[0]);
  const [tagsText, setTagsText] = useState('');
  const [checklist, setChecklist] = useState<JournalChecklistItem[]>([]);
  const [newCheckText, setNewCheckText] = useState('');
  const [photoIds, setPhotoIds] = useState<string[]>([]);
  const [weeklyRangeStart, setWeeklyRangeStart] = useState('');
  const [weeklyRangeEnd, setWeeklyRangeEnd] = useState('');
  const [weeklyLabel, setWeeklyLabel] = useState('');
  const [uploading, setUploading] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Calendar view state
  const [selectedCalDate, setSelectedCalDate] = useState(todayISO());

  // Autosave draft when creating new note
  useEffect(() => {
    if (!editorOpen || editing) return;
    const t = setTimeout(() => {
      if (title.trim() || body.trim()) {
        onSaveDraft({
          title,
          date,
          time,
          body,
          category,
          tagsText,
          weeklyRangeStart,
          weeklyRangeEnd,
          weeklyLabel,
        });
      }
    }, 600);
    return () => clearTimeout(t);
  }, [editorOpen, editing, title, date, time, body, category, tagsText, weeklyRangeStart, weeklyRangeEnd, weeklyLabel, onSaveDraft]);

  const openNew = (isWeekly = false) => {
    setEditing(null);
    const d = !isWeekly && state.journalDraft ? state.journalDraft : null;
    setTitle(d?.title || '');
    setDate(d?.date || todayISO());
    setTime(d?.time || nowTimeHHMM());
    setBody(d?.body || '');
    setCategory(isWeekly ? 'Weekly Journal' : d?.category || 'Refleksi');
    setTagsText(d?.tagsText || '');
    setChecklist([]);
    setPhotoIds([]);
    setWeeklyRangeStart(d?.weeklyRangeStart || (isWeekly ? todayISO() : ''));
    setWeeklyRangeEnd(d?.weeklyRangeEnd || '');
    setWeeklyLabel(d?.weeklyLabel || '');
    setEditorOpen(true);
  };

  const openEdit = (n: JournalNote) => {
    setEditing(n);
    setTitle(n.title);
    setDate(n.date);
    setTime(n.time);
    setBody(n.body);
    setCategory(n.category);
    setTagsText(n.tags.join(', '));
    setChecklist(n.checklist || []);
    setPhotoIds(n.photoIds || []);
    setWeeklyRangeStart(n.weeklyRangeStart || '');
    setWeeklyRangeEnd(n.weeklyRangeEnd || '');
    setWeeklyLabel(n.weeklyLabel || '');
    setEditorOpen(true);
  };

  const applyFormat = (wrapLeft: string, wrapRight = wrapLeft) => {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = body.slice(start, end);
    const next = `${body.slice(0, start)}${wrapLeft}${selected || 'teks'}${wrapRight}${body.slice(end)}`;
    setBody(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + wrapLeft.length, start + wrapLeft.length + (selected || 'teks').length);
    }, 0);
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 1280, 0.78);
      const id = uid('journal_img');
      const ok = await saveMedia(id, dataUrl);
      if (ok) {
        setPhotoIds((prev) => [...prev, id]);
        onToast('Foto ditambahkan ke catatan.');
      } else {
        onToast('Gagal menyimpan foto ke penyimpanan lokal.');
      }
    } catch {
      onToast('Format gambar tidak dapat dibaca.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !body.trim()) {
      onToast('Isi judul atau cerita jurnal terlebih dahulu.');
      return;
    }
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const now = Date.now();
    if (editing) {
      onUpdateNote({
        ...editing,
        title: title.trim() || 'Catatan tanpa judul',
        date,
        time,
        body,
        category,
        tags,
        checklist,
        photoIds,
        weeklyRangeStart: weeklyRangeStart || undefined,
        weeklyRangeEnd: weeklyRangeEnd || undefined,
        weeklyLabel: weeklyLabel || undefined,
        updatedAt: now,
      });
      onToast('Jurnal diperbarui.');
    } else {
      onAddNote({
        id: uid('note'),
        title: title.trim() || 'Catatan tanpa judul',
        date,
        time,
        body,
        category,
        tags,
        checklist,
        photoIds,
        favorite: false,
        archived: false,
        weeklyRangeStart: weeklyRangeStart || undefined,
        weeklyRangeEnd: weeklyRangeEnd || undefined,
        weeklyLabel: weeklyLabel || undefined,
        updatedAt: now,
        createdAt: now,
      });
      onSaveDraft(null);
      onToast('Jurnal disimpan.');
    }
    setEditorOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...state.notes]
      .filter((n) => {
        if (filterMode === 'archived') return n.archived;
        if (n.archived) return false;
        if (filterMode === 'fav') return n.favorite;
        if (filterMode === 'weekly') return n.category === 'Weekly Journal' || Boolean(n.weeklyRangeStart);
        return true;
      })
      .filter((n) => catFilter === 'all' || n.category === catFilter)
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          (n.weeklyLabel || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
  }, [state.notes, search, filterMode, catFilter]);

  const calendarNoteDates = useMemo(() => {
    const map: Record<string, number> = {};
    for (const n of state.notes) {
      if (!n.archived) map[n.date] = (map[n.date] || 0) + 1;
    }
    return map;
  }, [state.notes]);

  const notesOnSelectedDate = state.notes.filter((n) => !n.archived && n.date === selectedCalDate);

  return (
    <div className="space-y-5">
      <BackHeader
        title="Journal & Notebook"
        subtitle="Catatan bebas, foto, checklist, dan Weekly Journal dengan rentang tanggal sendiri"
        action={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => openNew(true)}>
              Weekly
            </Button>
            <Button onClick={() => openNew(false)}>
              <Plus className="w-4 h-4" />
              Tulis
            </Button>
          </div>
        }
      />

      {state.journalDraft && !editorOpen && (
        <Card className="flex items-center justify-between gap-3 py-3.5 border-[var(--accent)]/35">
          <div className="min-w-0">
            <p className="text-xs text-[var(--accent)] font-medium">Draft tersimpan otomatis</p>
            <p className="text-sm font-medium truncate text-[#14232c] dark:text-[#e8eef2]">
              {state.journalDraft.title || state.journalDraft.body.slice(0, 60)}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" onClick={() => openNew(false)}>
              Lanjutkan
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onSaveDraft(null)}>
              Buang
            </Button>
          </div>
        </Card>
      )}

      {/* Search & Controls */}
      <Card className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6c808c] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul, isi, atau tag..."
              className="pl-10"
            />
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#e9eff2] dark:bg-[#1b2a35] gap-1 shrink-0">
            {(
              [
                { id: 'list', icon: List, label: 'Daftar' },
                { id: 'grid', icon: Grid, label: 'Grid' },
                { id: 'calendar', icon: Calendar, label: 'Kalender' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setLayout(v.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium ${
                  layout === v.id
                    ? 'bg-white dark:bg-[#142029] text-[#14232c] dark:text-[#e8eef2] shadow-sm'
                    : 'text-[#526673] dark:text-[#9fb2be]'
                }`}
              >
                <v.icon className="w-3.5 h-3.5" />
                {v.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'fav', label: 'Favorit' },
                { id: 'weekly', label: 'Weekly Journal' },
                { id: 'archived', label: 'Arsip' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  filterMode === f.id
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[#f4f7f9] dark:bg-[#0f1920] text-[#526673] dark:text-[#9fb2be]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <Select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="!w-auto !min-h-[36px] !py-1.5 !text-xs"
          >
            <option value="all">Semua kategori</option>
            {JOURNAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {/* Calendar View */}
      {layout === 'calendar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-5 space-y-3">
            <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2]">Pilih Tanggal</h3>
            <Input
              type="date"
              value={selectedCalDate}
              onChange={(e) => setSelectedCalDate(e.target.value)}
            />
            <div className="pt-2 space-y-1.5">
              <p className="text-xs text-[#6c808c]">Tanggal dengan catatan:</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(calendarNoteDates)
                  .sort((a, b) => b[0].localeCompare(a[0]))
                  .slice(0, 14)
                  .map(([dt, cnt]) => (
                    <button
                      key={dt}
                      type="button"
                      onClick={() => setSelectedCalDate(dt)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs tabular-nums ${
                        selectedCalDate === dt
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[#f4f7f9] dark:bg-[#0f1920] text-[#3c505c] dark:text-[#b2c4cf]'
                      }`}
                    >
                      {formatDateID(dt)} ({cnt})
                    </button>
                  ))}
              </div>
            </div>
          </Card>
          <Card className="lg:col-span-7 space-y-3">
            <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2]">
              Catatan pada {formatDateID(selectedCalDate)}
            </h3>
            {notesOnSelectedDate.length === 0 ? (
              <p className="text-sm text-[#6c808c] py-4">Tidak ada catatan pada tanggal ini.</p>
            ) : (
              <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
                {notesOnSelectedDate.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setViewing(n)}
                    className="w-full py-3 text-left"
                  >
                    <p className="font-display font-semibold text-sm text-[#14232c] dark:text-[#e8eef2]">{n.title}</p>
                    <p className="text-xs text-[#526673] dark:text-[#9fb2be] line-clamp-2 mt-1">{n.body}</p>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada jurnal"
            description="Mulai tulis cerita hari ini, ide, pengalaman menyenangkan, atau Weekly Journal bebas."
            action={
              <Button onClick={() => openNew(false)}>
                <Plus className="w-4 h-4" />
                Tulis Jurnal Pertama
              </Button>
            }
          />
        </Card>
      ) : (
        <div className={layout === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'space-y-4'}>
          {filtered.map((n) => (
            <Card key={n.id} className="space-y-3">
              {n.photoIds.length > 0 && (
                <PhotoThumb mediaKey={n.photoIds[0]} alt={n.title} className="w-full h-44 object-cover rounded-xl" />
              )}
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setViewing(n)}
                  className="text-left min-w-0 flex-1"
                >
                  <p className="text-xs text-[#6c808c]">
                    {n.weeklyRangeStart
                      ? `${n.weeklyLabel || 'Weekly Journal'} · ${formatDateID(n.weeklyRangeStart)} – ${
                          n.weeklyRangeEnd ? formatDateID(n.weeklyRangeEnd) : '...'
                        }`
                      : `${formatDateID(n.date)} · ${n.time} · ${n.category}`}
                    {n.isDemo ? (
                      <>
                        {' '}
                        · <DemoLabel />
                      </>
                    ) : null}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#14232c] dark:text-[#e8eef2] mt-0.5 truncate">
                    {n.title}
                  </h3>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateNote({ ...n, favorite: !n.favorite })}
                  aria-label="Favorit"
                  className={`p-2 rounded-lg shrink-0 ${
                    n.favorite ? 'text-[#d97706]' : 'text-[#94a8b3] hover:text-[#d97706]'
                  }`}
                >
                  <Star className={`w-4 h-4 ${n.favorite ? 'fill-current' : ''}`} />
                </button>
              </div>
              <p
                onClick={() => setViewing(n)}
                className="text-sm text-[#3c505c] dark:text-[#b2c4cf] whitespace-pre-wrap line-clamp-4 leading-relaxed cursor-pointer"
              >
                {n.body}
              </p>
              {n.tags.length > 0 && (
                <p className="text-xs text-[#6c808c]">
                  {n.tags.map((t) => `#${t}`).join('  ')}
                </p>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-[#14232c]/[0.06] dark:border-white/[0.07]">
                <span className="text-xs text-[#6c808c]">
                  {n.checklist.length > 0
                    ? `${n.checklist.filter((c) => c.done).length}/${n.checklist.length} checklist`
                    : n.photoIds.length > 0
                      ? `${n.photoIds.length} foto`
                      : 'Catatan teks'}
                </span>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => openEdit(n)}>
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateNote({ ...n, archived: !n.archived });
                      onToast(n.archived ? 'Dipulihkan dari arsip.' : 'Dipindahkan ke arsip.');
                    }}
                    className="p-2 rounded-lg text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                    title={n.archived ? 'Pulihkan' : 'Arsipkan'}
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(n)}
                    className="p-2 rounded-lg text-[#6c808c] hover:text-[#9b2c2c]"
                    title="Hapus"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Detail Viewer Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.title || ''}
        subtitle={viewing ? `${formatDateID(viewing.date)} · ${viewing.time} · ${viewing.category}` : ''}
        maxWidth="max-w-2xl"
      >
        {viewing && (
          <div className="space-y-4">
            {viewing.photoIds.map((pid) => (
              <PhotoThumb key={pid} mediaKey={pid} alt={viewing.title} className="w-full max-h-80 object-cover rounded-xl" />
            ))}
            {viewing.weeklyRangeStart && (
              <p className="text-xs font-medium text-[var(--accent)]">
                {viewing.weeklyLabel || 'Weekly Journal'} · {formatDateID(viewing.weeklyRangeStart)} –{' '}
                {viewing.weeklyRangeEnd ? formatDateID(viewing.weeklyRangeEnd) : 'sekarang'}
              </p>
            )}
            <p className="text-sm text-[#14232c] dark:text-[#e8eef2] whitespace-pre-wrap leading-relaxed">
              {viewing.body}
            </p>
            {viewing.checklist.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[#14232c]/[0.06] dark:border-white/[0.07]">
                {viewing.checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      const updated: JournalNote = {
                        ...viewing,
                        checklist: viewing.checklist.map((c) =>
                          c.id === item.id ? { ...c, done: !c.done } : c
                        ),
                      };
                      onUpdateNote(updated);
                      setViewing(updated);
                    }}
                    className="flex items-center gap-2 text-sm text-left"
                  >
                    {item.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#94a8b3]" />
                    )}
                    <span className={item.done ? 'line-through text-[#6c808c]' : ''}>{item.text}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-3">
              <Button
                variant="secondary"
                onClick={() => {
                  const n = viewing;
                  setViewing(null);
                  openEdit(n);
                }}
              >
                Edit Catatan
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Editor Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit Jurnal' : 'Tulis Jurnal'}
        subtitle={editing ? undefined : 'Draft tersimpan otomatis selama mengetik'}
        maxWidth="max-w-2xl"
      >
        <form className="space-y-4" onSubmit={handleSubmit}>
          <Field label="Judul">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul catatan..."
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Tanggal bebas">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Waktu">
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
            <Field label="Kategori">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {JOURNAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {category === 'Weekly Journal' && (
            <div className="p-3.5 rounded-xl bg-[#f4f7f9] dark:bg-[#0f1920] space-y-3">
              <p className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">
                Rentang tanggal Weekly Journal (bebas pilih sendiri)
              </p>
              <Input
                value={weeklyLabel}
                onChange={(e) => setWeeklyLabel(e.target.value)}
                placeholder="Label minggu, contoh: Minggu penuh pelajaran"
              />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tanggal mulai">
                  <Input
                    type="date"
                    value={weeklyRangeStart}
                    onChange={(e) => setWeeklyRangeStart(e.target.value)}
                  />
                </Field>
                <Field label="Tanggal akhir">
                  <Input
                    type="date"
                    value={weeklyRangeEnd}
                    onChange={(e) => setWeeklyRangeEnd(e.target.value)}
                  />
                </Field>
              </div>
            </div>
          )}

          {/* Simple Formatting Toolbar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">Isi jurnal</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => applyFormat('**')}
                  title="Tebal"
                  className="p-1.5 rounded-lg hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('*')}
                  title="Miring"
                  className="p-1.5 rounded-lg hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                >
                  <Italic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('<u>', '</u>')}
                  title="Garis bawah"
                  className="p-1.5 rounded-lg hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                >
                  <Underline className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('\n• ', '')}
                  title="Daftar poin"
                  className="p-1.5 rounded-lg hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
            <Textarea
              ref={bodyRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Ceritakan pengalaman, ide, refleksi, atau hal menyenangkan..."
              className="min-h-[160px]"
            />
          </div>

          {/* Checklist */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">Checklist</span>
            <div className="flex gap-2">
              <Input
                value={newCheckText}
                onChange={(e) => setNewCheckText(e.target.value)}
                placeholder="Tambah poin checklist..."
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (!newCheckText.trim()) return;
                  setChecklist((prev) => [...prev, { id: uid('cl'), text: newCheckText.trim(), done: false }]);
                  setNewCheckText('');
                }}
              >
                Tambah
              </Button>
            </div>
            {checklist.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-[#f4f7f9] dark:bg-[#0f1920]">
                <span>{item.text}</span>
                <button
                  type="button"
                  onClick={() => setChecklist((prev) => prev.filter((c) => c.id !== item.id))}
                  className="text-[#9b2c2c]"
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>

          {/* Photo upload */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">Foto dari galeri (IndexedDB)</span>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#e9eff2] dark:bg-[#1b2a35] text-sm font-medium cursor-pointer hover:opacity-90">
              <ImagePlus className="w-4 h-4" />
              {uploading ? 'Memproses foto...' : 'Tambah Foto'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handlePhotoUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {photoIds.length > 0 && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {photoIds.map((pid) => (
                  <div key={pid} className="relative">
                    <PhotoThumb mediaKey={pid} alt="Lampiran jurnal" className="w-full h-24 object-cover rounded-xl" />
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoIds((prev) => prev.filter((x) => x !== pid));
                        deleteMedia(pid);
                      }}
                      className="absolute top-1.5 right-1.5 px-2 py-1 rounded-lg bg-black/70 text-white text-[10px]"
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Field label="Tag (pisahkan dengan koma)">
            <Input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="refleksi, belajar, liburan"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Batal
            </Button>
            <Button type="submit">{editing ? 'Simpan Perubahan' : 'Simpan Jurnal'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus jurnal?"
        message={`Catatan "${deleteTarget?.title}" akan dihapus permanen.`}
        confirmLabel="Hapus"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteTarget.photoIds.forEach((pid) => deleteMedia(pid));
            onDeleteNote(deleteTarget.id);
            onToast('Jurnal dihapus.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

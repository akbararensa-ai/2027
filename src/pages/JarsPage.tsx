import { useState } from 'react';
import { ImagePlus, Lock, Pencil, Plus, Shuffle, Trash2 } from 'lucide-react';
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
  PhotoThumb,
  Select,
  Textarea,
} from '../components/UI';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../data/defaults';
import type { AppState, MemoryEntry, MemoryJar } from '../types';
import { compressImageFile, deleteMedia, saveMedia } from '../utils/idb';
import { formatDateID, todayISO, uid } from '../utils/time';

interface JarsPageProps {
  state: AppState;
  onBack: () => void;
  onAddJar: (jar: MemoryJar) => void;
  onUpdateJar: (jar: MemoryJar) => void;
  onDeleteJar: (id: string) => void;
  onToast: (msg: string) => void;
}

export function JarsPage({ state, onBack, onAddJar, onUpdateJar, onDeleteJar, onToast }: JarsPageProps) {
  const [activeJarId, setActiveJarId] = useState<string | null>(null);
  const [jarModalOpen, setJarModalOpen] = useState(false);
  const [editingJar, setEditingJar] = useState<MemoryJar | null>(null);
  const [jarName, setJarName] = useState('');
  const [jarDesc, setJarDesc] = useState('');
  const [jarColor, setJarColor] = useState(CATEGORY_COLORS[0]);
  const [jarIcon, setJarIcon] = useState('sun');

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MemoryEntry | null>(null);
  const [entryTitle, setEntryTitle] = useState('');
  const [entryBody, setEntryBody] = useState('');
  const [entryDate, setEntryDate] = useState(todayISO());
  const [entryUnlockDate, setEntryUnlockDate] = useState('');
  const [entryPhotoId, setEntryPhotoId] = useState<string | undefined>(undefined);

  const [randomMemory, setRandomMemory] = useState<{ jar: MemoryJar; entry: MemoryEntry } | null>(null);
  const [deleteJarTarget, setDeleteJarTarget] = useState<MemoryJar | null>(null);

  const activeJar = state.jars.find((j) => j.id === activeJarId) || null;
  const today = todayISO();

  const openCreateJar = () => {
    setEditingJar(null);
    setJarName('');
    setJarDesc('');
    setJarColor(CATEGORY_COLORS[0]);
    setJarIcon('sun');
    setJarModalOpen(true);
  };

  const openEditJar = (j: MemoryJar) => {
    setEditingJar(j);
    setJarName(j.name);
    setJarDesc(j.description);
    setJarColor(j.color);
    setJarIcon(j.icon);
    setJarModalOpen(true);
  };

  const saveJar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jarName.trim()) return;
    if (editingJar) {
      onUpdateJar({ ...editingJar, name: jarName.trim(), description: jarDesc, color: jarColor, icon: jarIcon });
      onToast('Toples diperbarui.');
    } else {
      onAddJar({
        id: uid('jar'),
        name: jarName.trim(),
        description: jarDesc,
        color: jarColor,
        icon: jarIcon,
        entries: [],
        createdAt: Date.now(),
      });
      onToast('Toples baru dibuat.');
    }
    setJarModalOpen(false);
  };

  const openAddEntry = () => {
    setEditingEntry(null);
    setEntryTitle('');
    setEntryBody('');
    setEntryDate(todayISO());
    setEntryUnlockDate('');
    setEntryPhotoId(undefined);
    setEntryModalOpen(true);
  };

  const openEditEntry = (entry: MemoryEntry) => {
    setEditingEntry(entry);
    setEntryTitle(entry.title);
    setEntryBody(entry.body);
    setEntryDate(entry.date);
    setEntryUnlockDate(entry.unlockDate || '');
    setEntryPhotoId(entry.photoId);
    setEntryModalOpen(true);
  };

  const saveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJar || !entryBody.trim()) return;
    let nextEntries: MemoryEntry[];
    if (editingEntry) {
      nextEntries = activeJar.entries.map((en) =>
        en.id === editingEntry.id
          ? {
              ...en,
              title: entryTitle.trim() || 'Kenangan',
              body: entryBody.trim(),
              date: entryDate,
              unlockDate: entryUnlockDate || undefined,
              photoId: entryPhotoId,
            }
          : en
      );
      onToast('Kenangan diperbarui.');
    } else {
      nextEntries = [
        {
          id: uid('je'),
          title: entryTitle.trim() || 'Kenangan',
          body: entryBody.trim(),
          date: entryDate,
          unlockDate: entryUnlockDate || undefined,
          photoId: entryPhotoId,
          createdAt: Date.now(),
        },
        ...activeJar.entries,
      ];
      onToast('Kenangan dimasukkan ke toples.');
    }
    onUpdateJar({ ...activeJar, entries: nextEntries });
    setEntryModalOpen(false);
  };

  const pickRandom = (targetJar?: MemoryJar) => {
    const pool: { jar: MemoryJar; entry: MemoryEntry }[] = [];
    const list = targetJar ? [targetJar] : state.jars;
    for (const j of list) {
      for (const e of j.entries) {
        if (!e.unlockDate || e.unlockDate <= today) {
          pool.push({ jar: j, entry: e });
        }
      }
    }
    if (pool.length === 0) {
      onToast('Belum ada kenangan terbuka untuk dipilih acak.');
      return;
    }
    setRandomMemory(pool[Math.floor(Math.random() * pool.length)]);
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await compressImageFile(file, 1080, 0.78);
      const id = uid('jar_img');
      if (await saveMedia(id, url)) {
        setEntryPhotoId(id);
      }
    } catch {
      onToast('Gagal membaca foto.');
    }
  };

  // Jar Detail View
  if (activeJar) {
    return (
      <div className="space-y-5">
        <BackHeader
          title={activeJar.name}
          subtitle={`${activeJar.entries.length} kenangan · ${activeJar.description || 'Toples digital'}`}
          onBack={() => setActiveJarId(null)}
          action={
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => pickRandom(activeJar)}>
                <Shuffle className="w-4 h-4" />
                Acak
              </Button>
              <Button onClick={openAddEntry}>
                <Plus className="w-4 h-4" />
                Isi
              </Button>
            </div>
          }
        />

        {activeJar.entries.length === 0 ? (
          <Card>
            <EmptyState
              title="Toples masih kosong"
              description="Simpan catatan bahagia, pencapaian, foto, atau pesan Time Capsule untuk masa depan."
              action={
                <Button onClick={openAddEntry}>
                  <Plus className="w-4 h-4" />
                  Tambah Kenangan
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {activeJar.entries.map((entry) => {
              const locked = Boolean(entry.unlockDate && entry.unlockDate > today);
              return (
                <Card key={entry.id} className="space-y-3">
                  {locked ? (
                    <div className="py-8 text-center space-y-2">
                      <Lock className="w-7 h-7 mx-auto text-[#6c808c]" />
                      <p className="font-display font-semibold text-[#14232c] dark:text-[#e8eef2]">
                        Time Capsule Terkunci
                      </p>
                      <p className="text-xs text-[#6c808c]">
                        Terbuka pada {formatDateID(entry.unlockDate || '')}
                      </p>
                    </div>
                  ) : (
                    <>
                      {entry.photoId && (
                        <PhotoThumb mediaKey={entry.photoId} alt={entry.title} className="w-full h-40 object-cover rounded-xl" />
                      )}
                      <div>
                        <p className="text-xs text-[#6c808c]">
                          {formatDateID(entry.date)}
                          {entry.unlockDate ? ` · Capsule terbuka ${formatDateID(entry.unlockDate)}` : ''}
                          {entry.isDemo ? (
                            <>
                              {' '}
                              · <DemoLabel />
                            </>
                          ) : null}
                        </p>
                        <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2] mt-0.5">
                          {entry.title}
                        </h3>
                        <p className="text-sm text-[#3c505c] dark:text-[#b2c4cf] mt-1.5 whitespace-pre-wrap leading-relaxed">
                          {entry.body}
                        </p>
                      </div>
                      <div className="flex justify-end gap-1 pt-2 border-t border-[#14232c]/[0.06] dark:border-white/[0.07]">
                        <Button size="sm" variant="ghost" onClick={() => openEditEntry(entry)}>
                          Edit
                        </Button>
                        <button
                          type="button"
                          onClick={() => {
                            if (entry.photoId) deleteMedia(entry.photoId);
                            onUpdateJar({
                              ...activeJar,
                              entries: activeJar.entries.filter((x) => x.id !== entry.id),
                            });
                            onToast('Kenangan dihapus.');
                          }}
                          className="p-2 rounded-lg text-[#6c808c] hover:text-[#9b2c2c]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        <Modal
          open={entryModalOpen}
          onClose={() => setEntryModalOpen(false)}
          title={editingEntry ? 'Edit Kenangan' : 'Masukkan Kenangan ke Toples'}
        >
          <form className="space-y-4" onSubmit={saveEntry}>
            <Field label="Judul singkat">
              <Input
                value={entryTitle}
                onChange={(e) => setEntryTitle(e.target.value)}
                placeholder="Contoh: Momen membanggakan minggu ini"
              />
            </Field>
            <Field label="Isi kenangan / pesan">
              <Textarea
                value={entryBody}
                onChange={(e) => setEntryBody(e.target.value)}
                placeholder="Tuliskan cerita, rasa syukur, atau pesan..."
                required
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tanggal kenangan">
                <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
              </Field>
              <Field label="Buka Time Capsule (opsional)">
                <Input
                  type="date"
                  value={entryUnlockDate}
                  onChange={(e) => setEntryUnlockDate(e.target.value)}
                />
              </Field>
            </div>
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#e9eff2] dark:bg-[#1b2a35] text-sm font-medium cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                {entryPhotoId ? 'Ganti Foto' : 'Tambah Foto (opsional)'}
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
              {entryPhotoId && (
                <PhotoThumb mediaKey={entryPhotoId} alt="Preview" className="w-full h-36 object-cover rounded-xl" />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEntryModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit">Simpan</Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={Boolean(randomMemory)}
          onClose={() => setRandomMemory(null)}
          title={randomMemory?.jar.name || 'Kenangan Acak'}
          subtitle={randomMemory ? formatDateID(randomMemory.entry.date) : ''}
        >
          {randomMemory && (
            <div className="space-y-3">
              {randomMemory.entry.photoId && (
                <PhotoThumb mediaKey={randomMemory.entry.photoId} alt={randomMemory.entry.title} className="w-full h-48 object-cover rounded-xl" />
              )}
              <h3 className="font-display text-lg font-bold">{randomMemory.entry.title}</h3>
              <p className="text-sm text-[#3c505c] dark:text-[#b2c4cf] whitespace-pre-wrap leading-relaxed">
                {randomMemory.entry.body}
              </p>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <BackHeader
        title="Memory Jars"
        subtitle="Toples digital elegan untuk kebahagiaan, kenangan, pencapaian, dan Time Capsule"
        onBack={onBack}
        action={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => pickRandom()}>
              <Shuffle className="w-4 h-4" />
              Acak
            </Button>
            <Button onClick={openCreateJar}>
              <Plus className="w-4 h-4" />
              Toples
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {state.jars.map((jar) => {
          const lockedCount = jar.entries.filter((e) => e.unlockDate && e.unlockDate > today).length;
          return (
            <Card key={jar.id} className="flex flex-col justify-between gap-4">
              <button
                type="button"
                onClick={() => setActiveJarId(jar.id)}
                className="text-left flex items-start gap-4 w-full"
              >
                {/* Minimalist glass jar silhouette */}
                <div className="w-16 h-20 rounded-2xl relative flex flex-col items-center justify-end p-2 border border-[#14232c]/12 dark:border-white/15 bg-gradient-to-b from-white/50 to-[#e9eff2]/80 dark:from-white/5 dark:to-[#1b2a35] shrink-0 overflow-hidden">
                  <div className="w-10 h-1.5 rounded-full bg-[#14232c]/20 dark:bg-white/20 absolute top-1.5" />
                  <div
                    className="w-full rounded-xl transition-all duration-500 flex items-center justify-center text-white"
                    style={{
                      backgroundColor: jar.color,
                      height: `${Math.min(72, Math.max(28, 28 + jar.entries.length * 8))}%`,
                    }}
                  >
                    <CategoryIcon name={jar.icon} className="w-4 h-4" />
                  </div>
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <h3 className="font-display text-lg font-bold text-[#14232c] dark:text-[#e8eef2] truncate">
                    {jar.name}
                  </h3>
                  <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-1 line-clamp-2">
                    {jar.description || 'Simpan catatan berharga di toples ini.'}
                  </p>
                  <p className="text-xs text-[#6c808c] tabular-nums mt-2">
                    {jar.entries.length} isi{lockedCount > 0 ? ` · ${lockedCount} terkunci` : ''}
                  </p>
                </div>
              </button>

              <div className="flex items-center justify-between pt-3 border-t border-[#14232c]/[0.06] dark:border-white/[0.07]">
                <Button size="sm" variant="secondary" onClick={() => setActiveJarId(jar.id)}>
                  Buka Toples
                </Button>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openEditJar(jar)}
                    className="p-2 rounded-lg text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35]"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteJarTarget(jar)}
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

      {/* Create / Edit Jar Modal */}
      <Modal
        open={jarModalOpen}
        onClose={() => setJarModalOpen(false)}
        title={editingJar ? 'Edit Toples' : 'Buat Toples Baru'}
      >
        <form className="space-y-4" onSubmit={saveJar}>
          <Field label="Nama toples">
            <Input
              value={jarName}
              onChange={(e) => setJarName(e.target.value)}
              placeholder="Contoh: Gratitude Jar"
              required
            />
          </Field>
          <Field label="Deskripsi">
            <Textarea
              value={jarDesc}
              onChange={(e) => setJarDesc(e.target.value)}
              placeholder="Apa yang disimpan di dalam toples ini?"
            />
          </Field>
          <Field label="Ikon">
            <Select value={jarIcon} onChange={(e) => setJarIcon(e.target.value)}>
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
                  onClick={() => setJarColor(col)}
                  className={`w-8 h-8 rounded-full border-2 ${
                    jarColor === col ? 'border-[#14232c] dark:border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setJarModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>

      {/* Random memory modal */}
      <Modal
        open={Boolean(randomMemory)}
        onClose={() => setRandomMemory(null)}
        title={randomMemory?.jar.name || 'Kenangan Acak'}
        subtitle={randomMemory ? formatDateID(randomMemory.entry.date) : ''}
      >
        {randomMemory && (
          <div className="space-y-3">
            {randomMemory.entry.photoId && (
              <PhotoThumb mediaKey={randomMemory.entry.photoId} alt={randomMemory.entry.title} className="w-full h-48 object-cover rounded-xl" />
            )}
            <h3 className="font-display text-lg font-bold">{randomMemory.entry.title}</h3>
            <p className="text-sm text-[#3c505c] dark:text-[#b2c4cf] whitespace-pre-wrap leading-relaxed">
              {randomMemory.entry.body}
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteJarTarget)}
        title="Hapus toples?"
        message={`Toples "${deleteJarTarget?.name}" dan seluruh ${deleteJarTarget?.entries.length || 0} kenangan di dalamnya akan dihapus.`}
        confirmLabel="Hapus"
        danger
        onCancel={() => setDeleteJarTarget(null)}
        onConfirm={() => {
          if (deleteJarTarget) {
            deleteJarTarget.entries.forEach((e) => {
              if (e.photoId) deleteMedia(e.photoId);
            });
            onDeleteJar(deleteJarTarget.id);
            onToast('Toples dihapus.');
          }
          setDeleteJarTarget(null);
        }}
      />
    </div>
  );
}

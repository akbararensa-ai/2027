import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ImagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
  Select,
  Textarea,
} from '../components/UI';
import { CATEGORY_COLORS, TRANSACTION_CATEGORIES } from '../data/defaults';
import type { AppState, MoneyTransaction, PiggyBank, RecurringFreq } from '../types';
import { compressImageFile, deleteMedia, saveMedia } from '../utils/idb';
import { formatCurrency, formatDateID, monthStamp, todayISO, uid } from '../utils/time';

interface MoneyPageProps {
  state: AppState;
  onBack: () => void;
  onAddTransaction: (tx: MoneyTransaction) => void;
  onUpdateTransaction: (tx: MoneyTransaction) => void;
  onDeleteTransaction: (id: string) => void;
  onSetBudget: (category: string, limit: number) => void;
  onAddPiggy: (piggy: PiggyBank) => void;
  onUpdatePiggy: (piggy: PiggyBank) => void;
  onDeletePiggy: (id: string) => void;
  onPiggyTransfer: (piggyId: string, direction: 'to_piggy' | 'from_piggy', amount: number, note: string) => void;
  onToast: (msg: string) => void;
}

export function MoneyPage({
  state,
  onBack,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onSetBudget,
  onAddPiggy,
  onUpdatePiggy,
  onDeletePiggy,
  onPiggyTransfer,
  onToast,
}: MoneyPageProps) {
  const [tab, setTab] = useState<'ledger' | 'piggy' | 'budget'>('ledger');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'year' | 'all'>('month');

  // Transaction modal
  const [txModal, setTxModal] = useState(false);
  const [editingTx, setEditingTx] = useState<MoneyTransaction | null>(null);
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState(TRANSACTION_CATEGORIES.expense[0]);
  const [txDate, setTxDate] = useState(todayISO());
  const [txNote, setTxNote] = useState('');
  const [txRecurring, setTxRecurring] = useState<RecurringFreq>('none');
  const [txReceiptId, setTxReceiptId] = useState<string | undefined>(undefined);
  const [deleteTxTarget, setDeleteTxTarget] = useState<MoneyTransaction | null>(null);

  // Piggy modal
  const [piggyModal, setPiggyModal] = useState(false);
  const [editingPiggy, setEditingPiggy] = useState<PiggyBank | null>(null);
  const [pgName, setPgName] = useState('');
  const [pgTarget, setPgTarget] = useState('');
  const [pgDate, setPgDate] = useState('');
  const [pgDesc, setPgDesc] = useState('');
  const [pgColor, setPgColor] = useState(CATEGORY_COLORS[0]);
  const [transferTarget, setTransferTarget] = useState<PiggyBank | null>(null);
  const [transferDir, setTransferDir] = useState<'to_piggy' | 'from_piggy'>('to_piggy');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [deletePgTarget, setDeletePgTarget] = useState<PiggyBank | null>(null);

  // Budget form
  const [budgetCat, setBudgetCat] = useState(TRANSACTION_CATEGORIES.expense[0]);
  const [budgetLimit, setBudgetLimit] = useState('');

  const cur = state.settings.currencySymbol || 'Rp';
  const today = todayISO();
  const thisMonth = monthStamp();

  // Consistent balance math:
  // netWorth = sum(income) - sum(expense)
  // totalPiggy = sum(piggyBanks.currentAmount)
  // mainWallet = netWorth - sum(transfers to piggy) + sum(transfers from piggy)
  const { netWorth, mainWallet, totalPiggy } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    let netTransferredOut = 0;
    for (const tx of state.transactions) {
      if (tx.type === 'income') inc += tx.amount;
      else if (tx.type === 'expense') exp += tx.amount;
      else if (tx.type === 'transfer') {
        netTransferredOut += tx.transferDirection === 'to_piggy' ? tx.amount : -tx.amount;
      }
    }
    const piggySum = state.piggyBanks.reduce((s, p) => s + p.currentAmount, 0);
    return {
      netWorth: inc - exp,
      mainWallet: inc - exp - netTransferredOut,
      totalPiggy: piggySum,
    };
  }, [state.transactions, state.piggyBanks]);

  const periodFiltered = useMemo(() => {
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const weekISO = weekAgo.toISOString().slice(0, 10);
    const yearStr = String(now.getFullYear());

    return state.transactions.filter((tx) => {
      if (period === 'today') return tx.date === today;
      if (period === 'week') return tx.date >= weekISO && tx.date <= today;
      if (period === 'month') return tx.date.startsWith(thisMonth);
      if (period === 'year') return tx.date.startsWith(yearStr);
      return true;
    });
  }, [state.transactions, period, today, thisMonth]);

  const periodIncome = periodFiltered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const periodExpense = periodFiltered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const expenseByCat = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of periodFiltered) {
      if (tx.type !== 'expense') continue;
      map[tx.category] = (map[tx.category] || 0) + tx.amount;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [periodFiltered]);

  const visibleTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...periodFiltered]
      .filter((tx) => typeFilter === 'all' || tx.type === typeFilter)
      .filter((tx) => {
        if (!q) return true;
        return (
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          tx.note.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [periodFiltered, typeFilter, search]);

  const openNewTx = (type: 'income' | 'expense' = 'expense') => {
    setEditingTx(null);
    setTxType(type);
    setTxTitle('');
    setTxAmount('');
    setTxCategory(TRANSACTION_CATEGORIES[type][0]);
    setTxDate(todayISO());
    setTxNote('');
    setTxRecurring('none');
    setTxReceiptId(undefined);
    setTxModal(true);
  };

  const openEditTx = (tx: MoneyTransaction) => {
    if (tx.type === 'transfer') {
      onToast('Transfer internal dikelola melalui menu Celengan agar saldo tetap konsisten.');
      return;
    }
    setEditingTx(tx);
    setTxType(tx.type);
    setTxTitle(tx.title);
    setTxAmount(String(tx.amount));
    setTxCategory(tx.category);
    setTxDate(tx.date);
    setTxNote(tx.note);
    setTxRecurring(tx.recurring);
    setTxReceiptId(tx.receiptPhotoId);
    setTxModal(true);
  };

  const saveTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!txTitle.trim() || !Number.isFinite(amt) || amt <= 0) {
      onToast('Masukkan keterangan dan nominal lebih dari 0.');
      return;
    }
    if (editingTx) {
      onUpdateTransaction({
        ...editingTx,
        type: txType,
        title: txTitle.trim(),
        amount: amt,
        category: txCategory,
        date: txDate,
        note: txNote,
        recurring: txRecurring,
        receiptPhotoId: txReceiptId,
      });
      onToast('Transaksi diperbarui.');
    } else {
      onAddTransaction({
        id: uid('tx'),
        type: txType,
        title: txTitle.trim(),
        amount: amt,
        category: txCategory,
        date: txDate,
        note: txNote,
        recurring: txRecurring,
        receiptPhotoId: txReceiptId,
        createdAt: Date.now(),
      });
      onToast('Transaksi dicatat.');
    }
    setTxModal(false);
  };

  const savePiggy = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(pgTarget);
    if (!pgName.trim() || !Number.isFinite(target) || target <= 0) return;
    if (editingPiggy) {
      onUpdatePiggy({
        ...editingPiggy,
        name: pgName.trim(),
        targetAmount: target,
        targetDate: pgDate,
        description: pgDesc,
        color: pgColor,
      });
      onToast('Celengan diperbarui.');
    } else {
      onAddPiggy({
        id: uid('piggy'),
        name: pgName.trim(),
        targetAmount: target,
        currentAmount: 0,
        targetDate: pgDate,
        color: pgColor,
        description: pgDesc,
        history: [],
        createdAt: Date.now(),
      });
      onToast('Celengan baru dibuat.');
    }
    setPiggyModal(false);
  };

  return (
    <div className="space-y-5">
      <BackHeader
        title="Money & Piggy Bank"
        subtitle="Arus kas terpisah dari transfer tabungan agar saldo tidak pernah dihitung ganda"
        onBack={onBack}
        action={
          tab === 'piggy' ? (
            <Button
              onClick={() => {
                setEditingPiggy(null);
                setPgName('');
                setPgTarget('');
                setPgDate('');
                setPgDesc('');
                setPgColor(CATEGORY_COLORS[0]);
                setPiggyModal(true);
              }}
            >
              <Plus className="w-4 h-4" />
              Celengan
            </Button>
          ) : (
            <Button onClick={() => openNewTx('expense')}>
              <Plus className="w-4 h-4" />
              Transaksi
            </Button>
          )
        }
      />

      {/* Balance Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <p className="text-xs text-[#526673] dark:text-[#9fb2be]">Saldo utama</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1 text-[#14232c] dark:text-[#e8eef2]">
            {formatCurrency(mainWallet, cur)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[#526673] dark:text-[#9fb2be]">Total celengan ({state.piggyBanks.length})</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1 text-[var(--accent)]">
            {formatCurrency(totalPiggy, cur)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[#526673] dark:text-[#9fb2be]">Kekayaan bersih (Masuk − Keluar)</p>
          <p className="font-display text-2xl font-bold tabular-nums mt-1 text-[#14232c] dark:text-[#e8eef2]">
            {formatCurrency(netWorth, cur)}
          </p>
        </Card>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-[#e4ecef] dark:bg-[#1b2a35] gap-1">
        {(
          [
            { id: 'ledger', label: 'Transaksi' },
            { id: 'piggy', label: 'Celengan Digital' },
            { id: 'budget', label: 'Anggaran Bulanan' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-[#142029] text-[#14232c] dark:text-[#e8eef2] shadow-sm'
                : 'text-[#526673] dark:text-[#9fb2be]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: LEDGER */}
      {tab === 'ledger' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2]">Ringkasan Periode</h3>
                <Select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as typeof period)}
                  className="!w-auto !min-h-[36px] !py-1 !text-xs"
                >
                  <option value="today">Hari ini</option>
                  <option value="week">Minggu ini</option>
                  <option value="month">Bulan ini</option>
                  <option value="year">Tahun ini</option>
                  <option value="all">Semua</option>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-[#f4f7f9] dark:bg-[#0f1920]">
                  <p className="text-xs text-[#6c808c]">Pemasukan</p>
                  <p className="font-display font-bold tabular-nums text-[#2d6a4f] dark:text-[#4ade80] mt-0.5">
                    {formatCurrency(periodIncome, cur)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#f4f7f9] dark:bg-[#0f1920]">
                  <p className="text-xs text-[#6c808c]">Pengeluaran</p>
                  <p className="font-display font-bold tabular-nums text-[#9b2c2c] dark:text-[#fca5a5] mt-0.5">
                    {formatCurrency(periodExpense, cur)}
                  </p>
                </div>
              </div>
              {expenseByCat.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <p className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">Distribusi Pengeluaran</p>
                  {expenseByCat.map(([cat, amt]) => (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span>{cat}</span>
                        <span className="text-[#6c808c]">
                          {formatCurrency(amt, cur)} ({Math.round((amt / Math.max(1, periodExpense)) * 100)}%)
                        </span>
                      </div>
                      <ProgressBar value={amt} max={periodExpense || 1} height="h-1.5" />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-7 space-y-4">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6c808c] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari transaksi..."
                    className="pl-10"
                  />
                </div>
                <Select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
                  className="!w-full sm:!w-40"
                >
                  <option value="all">Semua jenis</option>
                  <option value="income">Pemasukan</option>
                  <option value="expense">Pengeluaran</option>
                  <option value="transfer">Transfer internal</option>
                </Select>
              </div>

              {visibleTransactions.length === 0 ? (
                <EmptyState
                  title="Belum ada transaksi"
                  description="Catat pemasukan atau pengeluaran untuk memantau arus kas."
                />
              ) : (
                <div className="divide-y divide-[#14232c]/[0.06] dark:divide-white/[0.07]">
                  {visibleTransactions.map((tx) => (
                    <div key={tx.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            tx.type === 'income'
                              ? 'bg-[#e6f4ea] dark:bg-[#1a3326] text-[#2d6a4f] dark:text-[#4ade80]'
                              : tx.type === 'expense'
                                ? 'bg-[#fae8e8] dark:bg-[#3a1f22] text-[#9b2c2c] dark:text-[#fca5a5]'
                                : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          }`}
                        >
                          {tx.type === 'income' ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : tx.type === 'expense' ? (
                            <ArrowUpRight className="w-4 h-4" />
                          ) : (
                            <ArrowLeftRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#14232c] dark:text-[#e8eef2] truncate">
                            {tx.title}
                          </p>
                          <p className="text-xs text-[#6c808c]">
                            {tx.category} · {formatDateID(tx.date)}
                            {tx.recurring !== 'none' ? ` · Berulang ${tx.recurring}` : ''}
                            {tx.type === 'transfer' ? ' · Internal (bukan pengeluaran)' : ''}
                            {tx.isDemo ? (
                              <>
                                {' '}
                                · <DemoLabel />
                              </>
                            ) : null}
                          </p>
                          {tx.note && <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-0.5">{tx.note}</p>}
                          {tx.receiptPhotoId && (
                            <PhotoThumb mediaKey={tx.receiptPhotoId} alt="Struk" className="mt-2 w-28 h-20 object-cover rounded-lg" />
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`text-sm font-bold tabular-nums ${
                            tx.type === 'income'
                              ? 'text-[#2d6a4f] dark:text-[#4ade80]'
                              : tx.type === 'expense'
                                ? 'text-[#9b2c2c] dark:text-[#fca5a5]'
                                : 'text-[var(--accent)]'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatCurrency(tx.amount, cur)}
                        </span>
                        <div className="flex gap-1">
                          {tx.type !== 'transfer' && (
                            <button
                              type="button"
                              onClick={() => openEditTx(tx)}
                              className="p-1.5 text-[#6c808c] hover:text-[var(--accent)]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTxTarget(tx)}
                            className="p-1.5 text-[#6c808c] hover:text-[#9b2c2c]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: PIGGY BANKS */}
      {tab === 'piggy' && (
        <div className="space-y-4">
          {state.piggyBanks.length === 0 ? (
            <Card>
              <EmptyState
                title="Belum ada celengan"
                description="Buat tujuan tabungan dan transfer dari saldo utama tanpa dihitung dua kali sebagai pengeluaran."
                action={
                  <Button
                    onClick={() => {
                      setEditingPiggy(null);
                      setPgName('');
                      setPgTarget('');
                      setPgDate('');
                      setPgDesc('');
                      setPiggyModal(true);
                    }}
                  >
                    Buat Celengan
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {state.piggyBanks.map((pg) => {
                const pct = Math.min(100, Math.round((pg.currentAmount / Math.max(1, pg.targetAmount)) * 100));
                return (
                  <Card key={pg.id} className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-[#6c808c]">
                          {pct}% tercapai
                          {pg.targetDate ? ` · Target ${formatDateID(pg.targetDate)}` : ''}
                          {pg.isDemo ? (
                            <>
                              {' '}
                              · <DemoLabel />
                            </>
                          ) : null}
                        </p>
                        <h3 className="font-display text-lg font-bold text-[#14232c] dark:text-[#e8eef2] truncate">
                          {pg.name}
                        </h3>
                        {pg.description && (
                          <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-0.5">{pg.description}</p>
                        )}
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPiggy(pg);
                            setPgName(pg.name);
                            setPgTarget(String(pg.targetAmount));
                            setPgDate(pg.targetDate);
                            setPgDesc(pg.description);
                            setPgColor(pg.color);
                            setPiggyModal(true);
                          }}
                          className="p-2 text-[#526673] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35] rounded-lg"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletePgTarget(pg)}
                          className="p-2 text-[#6c808c] hover:text-[#9b2c2c] rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-sm tabular-nums">
                        <span className="font-bold text-[#14232c] dark:text-[#e8eef2]">
                          {formatCurrency(pg.currentAmount, cur)}
                        </span>
                        <span className="text-[#6c808c]">/ {formatCurrency(pg.targetAmount, cur)}</span>
                      </div>
                      <ProgressBar value={pg.currentAmount} max={pg.targetAmount} color={pg.color} height="h-2.5" />
                    </div>

                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setTransferTarget(pg);
                          setTransferDir('to_piggy');
                          setTransferAmount('');
                          setTransferNote('');
                        }}
                      >
                        Setor
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        onClick={() => {
                          setTransferTarget(pg);
                          setTransferDir('from_piggy');
                          setTransferAmount('');
                          setTransferNote('');
                        }}
                      >
                        Tarik
                      </Button>
                    </div>

                    {pg.history.length > 0 && (
                      <div className="pt-3 border-t border-[#14232c]/[0.06] dark:border-white/[0.07] space-y-1.5 max-h-36 overflow-y-auto">
                        {pg.history.slice(0, 5).map((h) => (
                          <div key={h.id} className="flex justify-between text-xs tabular-nums">
                            <span className="text-[#526673] dark:text-[#9fb2be] truncate">
                              {formatDateID(h.date)} · {h.note || (h.type === 'deposit' ? 'Setoran' : 'Penarikan')}
                            </span>
                            <span className={h.type === 'deposit' ? 'text-[#2d6a4f] dark:text-[#4ade80]' : 'text-[#9b2c2c] dark:text-[#fca5a5]'}>
                              {h.type === 'deposit' ? '+' : '-'}
                              {formatCurrency(h.amount, cur)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BUDGET */}
      {tab === 'budget' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-5">
            <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2] mb-3">
              Atur Anggaran Bulanan
            </h3>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const lim = Number(budgetLimit);
                if (!Number.isFinite(lim) || lim <= 0) return;
                onSetBudget(budgetCat, lim);
                setBudgetLimit('');
                onToast('Anggaran disimpan.');
              }}
            >
              <Field label="Kategori pengeluaran">
                <Select value={budgetCat} onChange={(e) => setBudgetCat(e.target.value)}>
                  {TRANSACTION_CATEGORIES.expense.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Batas bulanan">
                <Input
                  type="number"
                  min={1}
                  value={budgetLimit}
                  onChange={(e) => setBudgetLimit(e.target.value)}
                  placeholder="Contoh: 500000"
                  required
                />
              </Field>
              <Button type="submit" className="w-full">
                Simpan Anggaran
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-7 space-y-4">
            <h3 className="font-display font-bold text-[#14232c] dark:text-[#e8eef2]">
              Realisasi Bulan Ini ({thisMonth})
            </h3>
            {state.budgets.length === 0 ? (
              <p className="text-sm text-[#6c808c]">Belum ada anggaran ditetapkan.</p>
            ) : (
              <div className="space-y-4">
                {state.budgets.map((b) => {
                  const spent = state.transactions
                    .filter((t) => t.type === 'expense' && t.category === b.category && t.date.startsWith(thisMonth))
                    .reduce((s, t) => s + t.amount, 0);
                  const over = spent > b.limit;
                  return (
                    <div key={b.category} className="space-y-1.5">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{b.category}</span>
                        <span className={`tabular-nums ${over ? 'text-[#9b2c2c] font-semibold' : 'text-[#526673] dark:text-[#9fb2be]'}`}>
                          {formatCurrency(spent, cur)} / {formatCurrency(b.limit, cur)}
                        </span>
                      </div>
                      <ProgressBar value={spent} max={b.limit} color={over ? '#9b2c2c' : undefined} />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Transaction Modal */}
      <Modal open={txModal} onClose={() => setTxModal(false)} title={editingTx ? 'Edit Transaksi' : 'Catat Transaksi'}>
        <form className="space-y-4" onSubmit={saveTx}>
          <div className="grid grid-cols-2 gap-2">
            {(['expense', 'income'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => {
                  setTxType(tp);
                  setTxCategory(TRANSACTION_CATEGORIES[tp][0]);
                }}
                className={`py-2.5 min-h-[44px] rounded-xl text-sm font-medium border ${
                  txType === tp
                    ? 'bg-[var(--accent)] text-white border-transparent'
                    : 'bg-[#f4f7f9] dark:bg-[#0f1920] border-transparent text-[#526673] dark:text-[#9fb2be]'
                }`}
              >
                {tp === 'income' ? 'Pemasukan' : 'Pengeluaran'}
              </button>
            ))}
          </div>
          <Field label="Keterangan">
            <Input value={txTitle} onChange={(e) => setTxTitle(e.target.value)} placeholder="Contoh: Beli buku" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Nominal (${cur})`}>
              <Input type="number" min={1} value={txAmount} onChange={(e) => setTxAmount(e.target.value)} required />
            </Field>
            <Field label="Tanggal">
              <Input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori">
              <Select value={txCategory} onChange={(e) => setTxCategory(e.target.value)}>
                {TRANSACTION_CATEGORIES[txType].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Berulang">
              <Select value={txRecurring} onChange={(e) => setTxRecurring(e.target.value as RecurringFreq)}>
                <option value="none">Sekali</option>
                <option value="weekly">Mingguan</option>
                <option value="monthly">Bulanan</option>
              </Select>
            </Field>
          </div>
          <Field label="Catatan">
            <Textarea value={txNote} onChange={(e) => setTxNote(e.target.value)} placeholder="Catatan opsional..." />
          </Field>
          <div>
            <label className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-xl bg-[#e9eff2] dark:bg-[#1b2a35] text-xs font-medium cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              {txReceiptId ? 'Ganti Foto Struk' : 'Upload Foto Struk (opsional)'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const url = await compressImageFile(file, 1000, 0.75);
                    const id = uid('rcpt');
                    if (await saveMedia(id, url)) setTxReceiptId(id);
                  } catch {
                    onToast('Gagal membaca foto struk.');
                  }
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTxModal(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>

      {/* Piggy Modal */}
      <Modal open={piggyModal} onClose={() => setPiggyModal(false)} title={editingPiggy ? 'Edit Celengan' : 'Buat Celengan Baru'}>
        <form className="space-y-4" onSubmit={savePiggy}>
          <Field label="Nama celengan">
            <Input value={pgName} onChange={(e) => setPgName(e.target.value)} placeholder="Contoh: Dana Darurat" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Target (${cur})`}>
              <Input type="number" min={1} value={pgTarget} onChange={(e) => setPgTarget(e.target.value)} required />
            </Field>
            <Field label="Tanggal target (opsional)">
              <Input type="date" value={pgDate} onChange={(e) => setPgDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Deskripsi">
            <Input value={pgDesc} onChange={(e) => setPgDesc(e.target.value)} placeholder="Tujuan tabungan..." />
          </Field>
          <Field label="Warna">
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.slice(0, 6).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPgColor(c)}
                  className={`w-8 h-8 rounded-full border-2 ${pgColor === c ? 'border-[#14232c] dark:border-white scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPiggyModal(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal
        open={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        title={transferDir === 'to_piggy' ? `Setor ke ${transferTarget?.name}` : `Tarik dari ${transferTarget?.name}`}
        subtitle="Dicatat sebagai transfer internal sehingga tidak dihitung ganda sebagai pengeluaran."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!transferTarget) return;
            const amt = Number(transferAmount);
            if (!Number.isFinite(amt) || amt <= 0) {
              onToast('Nominal harus lebih dari 0.');
              return;
            }
            if (transferDir === 'from_piggy' && amt > transferTarget.currentAmount) {
              onToast('Saldo celengan tidak mencukupi.');
              return;
            }
            onPiggyTransfer(transferTarget.id, transferDir, amt, transferNote);
            setTransferTarget(null);
          }}
        >
          <Field label={`Nominal (${cur})`}>
            <Input type="number" min={1} value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} required />
          </Field>
          <Field label="Catatan">
            <Input value={transferNote} onChange={(e) => setTransferNote(e.target.value)} placeholder="Contoh: Sisihkan uang saku" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTransferTarget(null)}>Batal</Button>
            <Button type="submit">{transferDir === 'to_piggy' ? 'Setor Sekarang' : 'Tarik ke Saldo'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTxTarget)}
        title="Hapus transaksi?"
        message={`Transaksi "${deleteTxTarget?.title}" akan dihapus dan saldo otomatis disesuaikan.`}
        confirmLabel="Hapus"
        danger
        onCancel={() => setDeleteTxTarget(null)}
        onConfirm={() => {
          if (deleteTxTarget) {
            if (deleteTxTarget.receiptPhotoId) deleteMedia(deleteTxTarget.receiptPhotoId);
            onDeleteTransaction(deleteTxTarget.id);
            onToast('Transaksi dihapus.');
          }
          setDeleteTxTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletePgTarget)}
        title="Hapus celengan?"
        message={`Celengan "${deletePgTarget?.name}" akan dihapus.`}
        confirmLabel="Hapus"
        danger
        onCancel={() => setDeletePgTarget(null)}
        onConfirm={() => {
          if (deletePgTarget) {
            onDeletePiggy(deletePgTarget.id);
            onToast('Celengan dihapus.');
          }
          setDeletePgTarget(null);
        }}
      />
    </div>
  );
}

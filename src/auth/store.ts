import { createSeedState, LEGACY_V1_KEY, STORAGE_KEY } from '../data/defaults';
import type { AppState } from '../types';
import {
  clearNamespaceMedia,
  getRawMedia,
  migrateLegacyMediaToNamespace,
  saveMedia,
  setMediaNamespace,
} from '../utils/idb';
import { loadAccountState, rolloverTasks, saveAccountState } from '../utils/storage';
import { uid } from '../utils/time';
import {
  generateRecoveryCode,
  hashSecretPBKDF2,
  normalizeSecret,
  PBKDF2_ITERATIONS,
  validatePassword,
  validateUsername,
  verifySecretPBKDF2,
} from './crypto';
import type { AccountRecord, AccountsRegistry, SessionRecord } from './types';

export const ACCOUNTS_KEY = 'myLiFEOS-accounts-v1';
const SESSION_PERSIST_KEY = 'myLiFEOS-session-persist';
const SESSION_TEMP_KEY = 'myLiFEOS-session-temp';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

export function loadRegistry(): AccountsRegistry {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AccountsRegistry>;
      if (Array.isArray(parsed.accounts)) {
        return {
          version: 1,
          accounts: parsed.accounts,
          lastUsername: typeof parsed.lastUsername === 'string' ? parsed.lastUsername : '',
          demoDismissed: Boolean(parsed.demoDismissed),
        };
      }
    }
  } catch {
    // ignore corrupt registry
  }
  return { version: 1, accounts: [], lastUsername: '', demoDismissed: false };
}

export function saveRegistry(reg: AccountsRegistry): boolean {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(reg));
    return true;
  } catch {
    return false;
  }
}

export function getActiveSession(): SessionRecord | null {
  try {
    const temp = sessionStorage.getItem(SESSION_TEMP_KEY);
    if (temp) {
      const s = JSON.parse(temp) as SessionRecord;
      if (s?.accountId) return s;
    }
    const persist = localStorage.getItem(SESSION_PERSIST_KEY);
    if (persist) {
      const s = JSON.parse(persist) as SessionRecord;
      if (s?.accountId) return s;
    }
  } catch {
    // ignore
  }
  return null;
}

export function setActiveSession(accountId: string, rememberMe: boolean): SessionRecord {
  const now = Date.now();
  const record: SessionRecord = {
    accountId,
    rememberMe,
    createdAt: now,
    lastActiveAt: now,
  };
  try {
    sessionStorage.removeItem(SESSION_TEMP_KEY);
    localStorage.removeItem(SESSION_PERSIST_KEY);
    if (rememberMe) {
      localStorage.setItem(SESSION_PERSIST_KEY, JSON.stringify(record));
    } else {
      sessionStorage.setItem(SESSION_TEMP_KEY, JSON.stringify(record));
    }
  } catch {
    // ignore
  }
  return record;
}

export function touchActiveSession(): void {
  const s = getActiveSession();
  if (!s) return;
  const next = { ...s, lastActiveAt: Date.now() };
  try {
    if (next.rememberMe) {
      localStorage.setItem(SESSION_PERSIST_KEY, JSON.stringify(next));
    } else {
      sessionStorage.setItem(SESSION_TEMP_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
}

export function clearActiveSession(): void {
  try {
    sessionStorage.removeItem(SESSION_TEMP_KEY);
    localStorage.removeItem(SESSION_PERSIST_KEY);
  } catch {
    // ignore
  }
}

export function hasLegacyUnscopedData(): boolean {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_V1_KEY));
  } catch {
    return false;
  }
}

export function getAccountById(id: string): AccountRecord | null {
  return loadRegistry().accounts.find((a) => a.id === id) || null;
}

export function getAccountByUsername(username: string): AccountRecord | null {
  const target = username.trim().toLowerCase();
  return loadRegistry().accounts.find((a) => a.usernameLower === target) || null;
}

export async function getAccountWallpaperPreview(account: AccountRecord | null): Promise<string | null> {
  if (!account || !account.hasCustomWallpaper) return null;
  return getRawMedia(`${account.id}::custom_wallpaper`);
}

export function updateAccountMeta(accountId: string, patch: Partial<AccountRecord>): AccountRecord | null {
  const reg = loadRegistry();
  const idx = reg.accounts.findIndex((a) => a.id === accountId);
  if (idx < 0) return null;
  const updated: AccountRecord = { ...reg.accounts[idx], ...patch };
  reg.accounts[idx] = updated;
  saveRegistry(reg);
  return updated;
}

export async function registerAccount(input: {
  fullName: string;
  nickname: string;
  username: string;
  password: string;
  confirmPassword: string;
  birthDate: string;
  recoveryQuestion: string;
  recoveryAnswer: string;
  avatarDataUrl?: string | null;
  migrateLegacy?: boolean;
}): Promise<{ ok: true; account: AccountRecord; recoveryCode: string } | { ok: false; error: string }> {
  const uErr = validateUsername(input.username);
  if (uErr) return { ok: false, error: uErr };
  const pErr = validatePassword(input.password);
  if (pErr) return { ok: false, error: pErr };
  if (input.password !== input.confirmPassword) {
    return { ok: false, error: 'Konfirmasi password tidak cocok.' };
  }
  if (!input.fullName.trim()) {
    return { ok: false, error: 'Nama lengkap wajib diisi.' };
  }
  if (!input.recoveryAnswer.trim() || input.recoveryAnswer.trim().length < 2) {
    return { ok: false, error: 'Jawaban pemulihan akun wajib diisi (minimal 2 karakter).' };
  }

  const reg = loadRegistry();
  const usernameLower = input.username.trim().toLowerCase();
  if (reg.accounts.some((a) => a.usernameLower === usernameLower)) {
    return { ok: false, error: 'Username sudah digunakan. Pilih username lain.' };
  }

  const id = uid('acc');
  const pwHashed = await hashSecretPBKDF2(input.password, undefined, PBKDF2_ITERATIONS);
  const ansHashed = await hashSecretPBKDF2(normalizeSecret(input.recoveryAnswer), undefined, PBKDF2_ITERATIONS);
  const recoveryCode = generateRecoveryCode();
  const codeHashed = await hashSecretPBKDF2(normalizeSecret(recoveryCode), undefined, PBKDF2_ITERATIONS);

  const now = Date.now();
  const account: AccountRecord = {
    id,
    username: input.username.trim(),
    usernameLower,
    fullName: input.fullName.trim(),
    nickname: input.nickname.trim() || input.fullName.trim().split(' ')[0],
    birthDate: input.birthDate || '',
    createdAt: now,
    lastLoginAt: now,
    isDemo: false,
    passwordHash: pwHashed.hash,
    passwordSalt: pwHashed.salt,
    passwordIterations: pwHashed.iterations,
    recoveryQuestion: input.recoveryQuestion,
    recoveryAnswerHash: ansHashed.hash,
    recoveryAnswerSalt: ansHashed.salt,
    recoveryCodeHash: codeHashed.hash,
    recoveryCodeSalt: codeHashed.salt,
    autoLockMinutes: 0,
    failedAttempts: 0,
    lockoutUntil: 0,
    wallpaperPreset: 'alpine-fjord',
    hasCustomWallpaper: false,
    hasAvatar: Boolean(input.avatarDataUrl),
  };

  // Seed or migrate account state
  setMediaNamespace(id);
  let initialState: AppState;
  if (input.migrateLegacy) {
    initialState = await buildMigratedState(account);
  } else {
    initialState = createSeedState(false);
    initialState.profile = {
      ...initialState.profile,
      fullName: account.fullName,
      nickname: account.nickname,
      birthDate: account.birthDate,
      hasAvatar: Boolean(input.avatarDataUrl),
    };
  }

  if (input.avatarDataUrl) {
    await saveMedia('profile_avatar', input.avatarDataUrl);
    initialState.profile.hasAvatar = true;
  }

  const savedData = saveAccountState(id, initialState);
  if (!savedData.ok) {
    return { ok: false, error: savedData.error || 'Penyimpanan lokal penuh.' };
  }

  reg.accounts.push(account);
  reg.lastUsername = account.username;
  saveRegistry(reg);

  return { ok: true, account, recoveryCode };
}

async function buildMigratedState(account: AccountRecord): Promise<AppState> {
  let state = createSeedState(false);
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<AppState>;
      state = {
        ...state,
        ...parsed,
        tasks: Array.isArray(parsed.tasks) ? rolloverTasks(parsed.tasks) : state.tasks,
        profile: {
          ...state.profile,
          ...(parsed.profile || {}),
          fullName: parsed.profile?.fullName || account.fullName,
          nickname: parsed.profile?.nickname || account.nickname,
          birthDate: parsed.profile?.birthDate || account.birthDate,
        },
      };
      await migrateLegacyMediaToNamespace(account.id);
      if (state.settings?.hasCustomWallpaper) {
        account.hasCustomWallpaper = true;
      }
      if (state.settings?.wallpaperPreset) {
        account.wallpaperPreset = state.settings.wallpaperPreset;
      }
      return state;
    }
  } catch {
    // fall back
  }
  state.profile.fullName = account.fullName;
  state.profile.nickname = account.nickname;
  state.profile.birthDate = account.birthDate;
  return state;
}

export async function loginAccount(
  username: string,
  password: string,
  rememberMe: boolean
): Promise<{ ok: true; account: AccountRecord; session: SessionRecord } | { ok: false; error: string }> {
  const reg = loadRegistry();
  const idx = reg.accounts.findIndex((a) => a.usernameLower === username.trim().toLowerCase());
  if (idx < 0) {
    return { ok: false, error: 'Username atau password tidak sesuai.' };
  }
  const acc = reg.accounts[idx];
  const now = Date.now();
  if (acc.lockoutUntil > now) {
    const waitSec = Math.ceil((acc.lockoutUntil - now) / 1000);
    return { ok: false, error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${waitSec} detik.` };
  }

  const valid = await verifySecretPBKDF2(
    password,
    acc.passwordHash,
    acc.passwordSalt,
    acc.passwordIterations || PBKDF2_ITERATIONS
  );

  if (!valid) {
    const attempts = (acc.failedAttempts || 0) + 1;
    const locked = attempts >= MAX_FAILED_ATTEMPTS;
    reg.accounts[idx] = {
      ...acc,
      failedAttempts: locked ? 0 : attempts,
      lockoutUntil: locked ? now + LOCKOUT_MS : 0,
    };
    saveRegistry(reg);
    if (locked) {
      return { ok: false, error: 'Terlalu banyak percobaan gagal. Akun dikunci sementara selama 60 detik.' };
    }
    const left = MAX_FAILED_ATTEMPTS - attempts;
    return { ok: false, error: `Username atau password tidak sesuai. Sisa percobaan: ${left}.` };
  }

  const updated: AccountRecord = {
    ...acc,
    failedAttempts: 0,
    lockoutUntil: 0,
    lastLoginAt: now,
  };
  reg.accounts[idx] = updated;
  reg.lastUsername = updated.username;
  saveRegistry(reg);

  const session = setActiveSession(updated.id, rememberMe);
  setMediaNamespace(updated.id);
  return { ok: true, account: updated, session };
}

export async function verifyRecoveryMethod(
  username: string,
  method: 'question' | 'code',
  secretInput: string
): Promise<{ ok: true; account: AccountRecord } | { ok: false; error: string }> {
  const reg = loadRegistry();
  const idx = reg.accounts.findIndex((a) => a.usernameLower === username.trim().toLowerCase());
  if (idx < 0) return { ok: false, error: 'Akun tidak ditemukan.' };
  const acc = reg.accounts[idx];
  const now = Date.now();
  if (acc.lockoutUntil > now) {
    const waitSec = Math.ceil((acc.lockoutUntil - now) / 1000);
    return { ok: false, error: `Tunggu ${waitSec} detik sebelum mencoba kembali.` };
  }
  const normalized = normalizeSecret(secretInput);
  const ok =
    method === 'question'
      ? await verifySecretPBKDF2(normalized, acc.recoveryAnswerHash, acc.recoveryAnswerSalt, acc.passwordIterations)
      : await verifySecretPBKDF2(normalized, acc.recoveryCodeHash, acc.recoveryCodeSalt, acc.passwordIterations);

  if (!ok) {
    const attempts = (acc.failedAttempts || 0) + 1;
    reg.accounts[idx] = {
      ...acc,
      failedAttempts: attempts >= MAX_FAILED_ATTEMPTS ? 0 : attempts,
      lockoutUntil: attempts >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0,
    };
    saveRegistry(reg);
    return { ok: false, error: method === 'question' ? 'Jawaban pemulihan tidak sesuai.' : 'Kode pemulihan tidak valid.' };
  }
  reg.accounts[idx] = { ...acc, failedAttempts: 0, lockoutUntil: 0 };
  saveRegistry(reg);
  return { ok: true, account: acc };
}

export async function resetAccountPassword(
  accountId: string,
  newPassword: string,
  confirmPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const pErr = validatePassword(newPassword);
  if (pErr) return { ok: false, error: pErr };
  if (newPassword !== confirmPassword) {
    return { ok: false, error: 'Konfirmasi password baru tidak cocok.' };
  }
  const reg = loadRegistry();
  const idx = reg.accounts.findIndex((a) => a.id === accountId);
  if (idx < 0) return { ok: false, error: 'Akun tidak ditemukan.' };
  const hashed = await hashSecretPBKDF2(newPassword, undefined, PBKDF2_ITERATIONS);
  reg.accounts[idx] = {
    ...reg.accounts[idx],
    passwordHash: hashed.hash,
    passwordSalt: hashed.salt,
    passwordIterations: hashed.iterations,
    failedAttempts: 0,
    lockoutUntil: 0,
  };
  saveRegistry(reg);
  return { ok: true };
}

export async function changeAccountPassword(
  accountId: string,
  oldPassword: string,
  newPassword: string,
  confirmPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const acc = getAccountById(accountId);
  if (!acc) return { ok: false, error: 'Akun tidak ditemukan.' };
  const okOld = await verifySecretPBKDF2(oldPassword, acc.passwordHash, acc.passwordSalt, acc.passwordIterations);
  if (!okOld) return { ok: false, error: 'Password lama tidak sesuai.' };
  return resetAccountPassword(accountId, newPassword, confirmPassword);
}

export async function updateAccountRecovery(
  accountId: string,
  question: string,
  answer: string,
  regenerateCode: boolean
): Promise<{ ok: true; newRecoveryCode?: string } | { ok: false; error: string }> {
  if (!answer.trim() || answer.trim().length < 2) {
    return { ok: false, error: 'Jawaban pemulihan minimal 2 karakter.' };
  }
  const reg = loadRegistry();
  const idx = reg.accounts.findIndex((a) => a.id === accountId);
  if (idx < 0) return { ok: false, error: 'Akun tidak ditemukan.' };
  const ansHashed = await hashSecretPBKDF2(normalizeSecret(answer), undefined, PBKDF2_ITERATIONS);
  let newCode: string | undefined;
  let codeHash = reg.accounts[idx].recoveryCodeHash;
  let codeSalt = reg.accounts[idx].recoveryCodeSalt;
  if (regenerateCode) {
    newCode = generateRecoveryCode();
    const ch = await hashSecretPBKDF2(normalizeSecret(newCode), undefined, PBKDF2_ITERATIONS);
    codeHash = ch.hash;
    codeSalt = ch.salt;
  }
  reg.accounts[idx] = {
    ...reg.accounts[idx],
    recoveryQuestion: question,
    recoveryAnswerHash: ansHashed.hash,
    recoveryAnswerSalt: ansHashed.salt,
    recoveryCodeHash: codeHash,
    recoveryCodeSalt: codeSalt,
  };
  saveRegistry(reg);
  return { ok: true, newRecoveryCode: newCode };
}

export function changeAccountUsername(
  accountId: string,
  newUsername: string
): { ok: true; account: AccountRecord } | { ok: false; error: string } {
  const err = validateUsername(newUsername);
  if (err) return { ok: false, error: err };
  const reg = loadRegistry();
  const lower = newUsername.trim().toLowerCase();
  if (reg.accounts.some((a) => a.id !== accountId && a.usernameLower === lower)) {
    return { ok: false, error: 'Username sudah dipakai akun lain.' };
  }
  const idx = reg.accounts.findIndex((a) => a.id === accountId);
  if (idx < 0) return { ok: false, error: 'Akun tidak ditemukan.' };
  const updated: AccountRecord = {
    ...reg.accounts[idx],
    username: newUsername.trim(),
    usernameLower: lower,
  };
  reg.accounts[idx] = updated;
  reg.lastUsername = updated.username;
  saveRegistry(reg);
  return { ok: true, account: updated };
}

export async function enterDemoAccount(): Promise<{ account: AccountRecord; session: SessionRecord }> {
  const reg = loadRegistry();
  let demo = reg.accounts.find((a) => a.isDemo);
  if (!demo) {
    const id = 'demo_sandbox_account';
    demo = {
      id,
      username: 'demo',
      usernameLower: 'demo',
      fullName: 'Akun Demo myLiFEOS',
      nickname: 'Demo',
      birthDate: '',
      createdAt: Date.now(),
      lastLoginAt: Date.now(),
      isDemo: true,
      // Demo sandbox uses no real password and cannot access personal accounts
      passwordHash: '',
      passwordSalt: '',
      passwordIterations: PBKDF2_ITERATIONS,
      recoveryQuestion: '',
      recoveryAnswerHash: '',
      recoveryAnswerSalt: '',
      recoveryCodeHash: '',
      recoveryCodeSalt: '',
      autoLockMinutes: 0,
      failedAttempts: 0,
      lockoutUntil: 0,
      wallpaperPreset: 'coastal-mist',
      hasCustomWallpaper: false,
      hasAvatar: false,
    };
    const demoState = createSeedState(true);
    demoState.profile.fullName = 'Akun Demo myLiFEOS';
    demoState.profile.nickname = 'Demo';
    demoState.settings.wallpaperPreset = 'coastal-mist';
    saveAccountState(id, demoState);
    reg.accounts.push(demo);
    reg.demoDismissed = false;
    saveRegistry(reg);
  } else {
    demo.lastLoginAt = Date.now();
    saveRegistry(reg);
  }
  const session = setActiveSession(demo.id, false);
  setMediaNamespace(demo.id);
  return { account: demo, session };
}

export async function deleteAccountPermanently(accountId: string): Promise<void> {
  const reg = loadRegistry();
  const target = reg.accounts.find((a) => a.id === accountId);
  reg.accounts = reg.accounts.filter((a) => a.id !== accountId);
  if (target?.isDemo) {
    reg.demoDismissed = true;
  }
  if (reg.lastUsername.toLowerCase() === target?.usernameLower) {
    reg.lastUsername = reg.accounts[0]?.username || '';
  }
  saveRegistry(reg);
  try {
    localStorage.removeItem(`myLiFEOS-data-${accountId}`);
  } catch {
    // ignore
  }
  await clearNamespaceMedia(accountId);
  const s = getActiveSession();
  if (s?.accountId === accountId) clearActiveSession();
}

export function loadActiveAccountAppState(account: AccountRecord): AppState {
  setMediaNamespace(account.id);
  return loadAccountState(account.id, account.isDemo);
}

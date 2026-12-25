export interface AccountRecord {
  id: string;
  username: string;
  usernameLower: string;
  fullName: string;
  nickname: string;
  birthDate: string;
  createdAt: number;
  lastLoginAt: number;
  isDemo?: boolean;
  // Credential hashes (PBKDF2-SHA256 + unique salt — never plaintext!)
  passwordHash: string;
  passwordSalt: string;
  passwordIterations: number;
  // Recovery method 1: Security question
  recoveryQuestion: string;
  recoveryAnswerHash: string;
  recoveryAnswerSalt: string;
  // Recovery method 2: One-time / regenerable recovery code
  recoveryCodeHash: string;
  recoveryCodeSalt: string;
  // Security preferences
  autoLockMinutes: number; // 0 = off
  failedAttempts: number;
  lockoutUntil: number;
  // Preview metadata for login screen wallpaper
  wallpaperPreset: string;
  hasCustomWallpaper: boolean;
  hasAvatar: boolean;
}

export interface SessionRecord {
  accountId: string;
  rememberMe: boolean;
  createdAt: number;
  lastActiveAt: number;
}

export interface AccountsRegistry {
  version: number;
  accounts: AccountRecord[];
  lastUsername: string;
  demoDismissed: boolean;
}

export const RECOVERY_QUESTIONS = [
  'Apa nama sekolah dasar pertamamu?',
  'Di kota mana kamu lahir?',
  'Siapa nama sahabat masa kecilmu?',
  'Apa judul buku atau film favoritmu sepanjang masa?',
  'Apa nama hewan peliharaan pertamamu?',
  'Siapa nama guru yang paling berkesan bagimu?',
];

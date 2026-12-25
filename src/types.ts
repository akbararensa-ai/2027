export type RoutePage =
  | 'home'
  | 'time'
  | 'journal'
  | 'reports'
  | 'more'
  | 'tasks'
  | 'jars'
  | 'skills'
  | 'money'
  | 'habits'
  | 'goals'
  | 'projects'
  | 'calendar'
  | 'mood'
  | 'timeline'
  | 'profile'
  | 'account'
  | 'settings'
  | 'wallpaper';

export type AccentColor = 'teal' | 'ocean' | 'forest' | 'slate' | 'amber' | 'rose';
export type ThemeMode = 'light' | 'dark';

export interface AllocationCategory {
  id: string;
  name: string;
  hours: number;
  color: string;
  icon: string;
  order: number;
  isSleep?: boolean;
  isDefault?: boolean;
}

export interface AllocationPreset {
  id: string;
  name: string;
  description: string;
  allocations: AllocationCategory[];
}

export interface SessionPause {
  start: number;
  end: number;
}

export interface ActivitySession {
  id: string;
  modeId: string;
  modeName: string;
  skillId?: string;
  projectId?: string;
  start: number;
  end: number;
  pausedMs: number;
  note: string;
  sleepQuality?: number;
  isDemo?: boolean;
}

export interface ActiveSession {
  modeId: string;
  modeName: string;
  skillId?: string;
  projectId?: string;
  start: number;
  pausedAt: number | null;
  totalPausedMs: number;
  targetMinutes: number;
  note: string;
}

export interface SleepState {
  active: {
    start: number;
    note: string;
  } | null;
  targetHours: number;
}

export type TaskType =
  | 'Permanent'
  | 'Temporary'
  | 'Daily'
  | 'Weekly'
  | 'Monthly'
  | 'Scheduled'
  | 'Project';

export type TaskPriority = 'Low' | 'Medium' | 'High';

export interface SubTask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskCompletionRecord {
  date: string;
  completedAt: number;
}

export interface TaskItem {
  id: string;
  title: string;
  type: TaskType;
  modeId: string;
  priority: TaskPriority;
  deadline: string;
  reminderTime: string;
  description: string;
  subtasks: SubTask[];
  projectId?: string;
  done: boolean;
  archived: boolean;
  completedAt?: number;
  lastRolloverStamp?: string;
  completionHistory: TaskCompletionRecord[];
  createdAt: number;
  isDemo?: boolean;
}

export interface JournalChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface JournalNote {
  id: string;
  title: string;
  date: string;
  time: string;
  body: string;
  checklist: JournalChecklistItem[];
  category: string;
  tags: string[];
  favorite: boolean;
  archived: boolean;
  photoIds: string[];
  weeklyRangeStart?: string;
  weeklyRangeEnd?: string;
  weeklyLabel?: string;
  updatedAt: number;
  createdAt: number;
  isDemo?: boolean;
}

export interface JournalDraft {
  title: string;
  date: string;
  time: string;
  body: string;
  category: string;
  tagsText: string;
  weeklyRangeStart: string;
  weeklyRangeEnd: string;
  weeklyLabel: string;
}

export interface MemoryEntry {
  id: string;
  title: string;
  body: string;
  date: string;
  photoId?: string;
  unlockDate?: string;
  createdAt: number;
  isDemo?: boolean;
}

export interface MemoryJar {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  entries: MemoryEntry[];
  createdAt: number;
  isDemo?: boolean;
}

export interface SkillMilestone {
  id: string;
  title: string;
  done: boolean;
  completedDate?: string;
}

export interface SkillProof {
  id: string;
  title: string;
  note: string;
  date: string;
  photoId?: string;
}

export interface SkillItem {
  id: string;
  name: string;
  description: string;
  dailyTargetMinutes: number;
  weeklyTargetHours: number;
  monthlyTargetHours: number;
  color: string;
  notes: string;
  roadmap: SkillMilestone[];
  proofs: SkillProof[];
  createdAt: number;
  isDemo?: boolean;
}

export type TransactionType = 'income' | 'expense' | 'transfer';
export type RecurringFreq = 'none' | 'weekly' | 'monthly';

export interface MoneyTransaction {
  id: string;
  type: TransactionType;
  title: string;
  amount: number;
  category: string;
  date: string;
  note: string;
  receiptPhotoId?: string;
  recurring: RecurringFreq;
  piggyBankId?: string;
  transferDirection?: 'to_piggy' | 'from_piggy';
  createdAt: number;
  isDemo?: boolean;
}

export interface MonthlyBudget {
  category: string;
  limit: number;
}

export interface PiggyTransaction {
  id: string;
  type: 'deposit' | 'withdraw';
  amount: number;
  date: string;
  note: string;
}

export interface PiggyBank {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  color: string;
  description: string;
  history: PiggyTransaction[];
  createdAt: number;
  isDemo?: boolean;
}

export interface HabitItem {
  id: string;
  name: string;
  category: string;
  targetPerWeek: number;
  color: string;
  note: string;
  completedDates: string[];
  createdAt: number;
  isDemo?: boolean;
}

export interface GoalMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  category: 'Personal' | 'Academic' | 'Financial' | 'Skill';
  timeframe: 'Weekly' | 'Monthly' | 'Yearly' | '5-Year';
  deadline: string;
  description: string;
  milestones: GoalMilestone[];
  manualProgress: number;
  createdAt: number;
  isDemo?: boolean;
}

export interface ProjectDoc {
  id: string;
  title: string;
  content: string;
  addedAt: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  status: 'Active' | 'Paused' | 'Completed';
  deadline: string;
  notes: string;
  docs: ProjectDoc[];
  createdAt: number;
  isDemo?: boolean;
}

export interface MoodEntry {
  id: string;
  date: string;
  time: string;
  mood: number; // 1..5
  energy: number; // 1..5
  focus: number; // 1..5
  sleepQuality: number; // 1..5
  note: string;
  createdAt: number;
  isDemo?: boolean;
}

export interface UserProfile {
  fullName: string;
  nickname: string;
  birthDate: string;
  gender: string;
  city: string;
  email: string;
  school: string;
  className: string;
  bio: string;
  hobbies: string;
  interests: string;
  skillsSummary: string;
  personalGoals: string;
  hasAvatar: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentColor;
  cycleStartHour: number;
  wallpaperPreset: string;
  wallpaperOverlay: number; // 0.15 .. 0.85
  wallpaperPosition: 'center' | 'top' | 'bottom';
  hasCustomWallpaper: boolean;
  demoDeleted: boolean;
  currencySymbol: string;
}

export interface AppState {
  version: number;
  allocations: AllocationCategory[];
  presets: AllocationPreset[];
  sessions: ActivitySession[];
  activeSession: ActiveSession | null;
  sleepState: SleepState;
  tasks: TaskItem[];
  notes: JournalNote[];
  journalDraft: JournalDraft | null;
  jars: MemoryJar[];
  skills: SkillItem[];
  transactions: MoneyTransaction[];
  budgets: MonthlyBudget[];
  piggyBanks: PiggyBank[];
  habits: HabitItem[];
  goals: GoalItem[];
  projects: ProjectItem[];
  moods: MoodEntry[];
  profile: UserProfile;
  settings: AppSettings;
}

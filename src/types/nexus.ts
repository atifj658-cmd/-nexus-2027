export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  dailyMission: string;
  themePreference: 'dark' | 'light';
  dailyCapacityMinutes: number;
}

export interface TaskItem {
  id: number;
  userId: number;
  plannedDate: string;
  originalDate: string;
  category: string;
  title: string;
  description: string;
  reason: string;
  expectedOutcome: string;
  estimatedMinutes: number;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'completed' | 'carried_over' | 'skipped';
  roadmapMonthKey: string | null;
  isGenerated: boolean;
  completedAt: string | null;
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  completed: boolean;
  category: string;
}

export interface RoadmapPhase {
  id: number;
  monthKey: string;
  monthLabel: string;
  quarterLabel: string;
  title: string;
  focusSummary: string;
  quarterlyObjectives: string[];
  milestones: RoadmapMilestone[];
  status: 'active' | 'upcoming' | 'completed';
  sortOrder: number;
}

export interface FypItem {
  id: number;
  phase: 'frontend' | 'backend' | 'database' | 'ai_rag';
  itemType: 'milestone' | 'task' | 'blocker' | 'note';
  title: string;
  details: string;
  deadline: string | null;
  status: 'todo' | 'in_progress' | 'blocked' | 'done';
  progressPercent: number;
}

export interface HabitItem {
  id: number;
  slug: string;
  name: string;
  category: string;
  targetPerWeek: number;
  unitLabel: string;
  sortOrder: number;
}

export interface HabitLogItem {
  id: number;
  habitId: number;
  logDate: string;
  completed: boolean;
  note: string;
}

export interface LearningTopic {
  id: number;
  name: string;
  track: string;
  status: 'Not Started' | 'Learning' | 'Practicing' | 'Completed';
  progressPercent: number;
  notes: string;
  resources: Array<{ title: string; url: string }>;
  sortOrder: number;
}

export interface BookItem {
  id: number;
  title: string;
  author: string;
  category: string;
  totalPages: number;
  currentPage: number;
  status: 'want_to_read' | 'reading' | 'completed';
  keyTakeaways: string;
  updatedAt: string;
}

export interface JournalEntry {
  id: number;
  entryDate: string;
  entryType: 'reflection' | 'technical_note' | 'weekly_note';
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
}

export interface OpportunityItem {
  id: number;
  kind: 'internship' | 'job' | 'hackathon' | 'freelance' | 'technology' | 'product_idea';
  title: string;
  organization: string;
  link: string;
  deadline: string | null;
  status: 'saved' | 'exploring' | 'applied' | 'interviewing' | 'archived';
  notes: string;
}

export interface DashboardPayload {
  today: string;
  weekStartDate: string;
  weekEndDate: string;
  weekDays: string[];
  user: UserProfile;
  todayTasks: TaskItem[];
  carryoverCount: number;
  weekSummary: {
    totalTasks: number;
    completedTasks: number;
  };
  activePhase: RoadmapPhase | null;
  habits: Array<HabitItem & { completedToday: boolean; weekCount: number }>;
  upcomingDeadlines: Array<{
    id: string;
    source: string;
    title: string;
    deadline: string;
    status: string;
  }>;
  learningSummary: {
    total: number;
    completed: number;
    active: number;
  };
  fypSummary: {
    total: number;
    done: number;
    blocked: number;
  };
}

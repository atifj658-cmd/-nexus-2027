import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface RoadmapMilestone {
  id: string;
  title: string;
  completed: boolean;
  category: string;
}

export interface LearningResource {
  title: string;
  url: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  dailyMission: text('daily_mission')
    .notNull()
    .default('Consolidate JavaScript & React fundamentals while advancing the DocMind frontend workspace.'),
  themePreference: text('theme_preference').notNull().default('dark'),
  dailyCapacityMinutes: integer('daily_capacity_minutes').notNull().default(240),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const roadmapPhases = pgTable(
  'roadmap_phases',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    monthKey: text('month_key').notNull(),
    monthLabel: text('month_label').notNull(),
    quarterLabel: text('quarter_label').notNull(),
    title: text('title').notNull(),
    focusSummary: text('focus_summary').notNull().default(''),
    quarterlyObjectives: jsonb('quarterly_objectives').$type<string[]>().notNull().default([]),
    milestones: jsonb('milestones').$type<RoadmapMilestone[]>().notNull().default([]),
    status: text('status').notNull().default('upcoming'),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [uniqueIndex('roadmap_user_month_idx').on(table.userId, table.monthKey)]
);

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  plannedDate: text('planned_date').notNull(),
  originalDate: text('original_date').notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  reason: text('reason').notNull().default(''),
  expectedOutcome: text('expected_outcome').notNull().default(''),
  estimatedMinutes: integer('estimated_minutes').notNull().default(30),
  priority: text('priority').notNull().default('medium'),
  status: text('status').notNull().default('pending'),
  roadmapMonthKey: text('roadmap_month_key'),
  isGenerated: boolean('is_generated').notNull().default(false),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const fypItems = pgTable('fyp_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  phase: text('phase').notNull(),
  itemType: text('item_type').notNull(),
  title: text('title').notNull(),
  details: text('details').notNull().default(''),
  deadline: text('deadline'),
  status: text('status').notNull().default('todo'),
  progressPercent: integer('progress_percent').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const habits = pgTable(
  'habits',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    category: text('category').notNull(),
    targetPerWeek: integer('target_per_week').notNull().default(7),
    unitLabel: text('unit_label').notNull().default('session'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
  },
  (table) => [uniqueIndex('habit_user_slug_idx').on(table.userId, table.slug)]
);

export const habitLogs = pgTable(
  'habit_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    habitId: integer('habit_id')
      .references(() => habits.id, { onDelete: 'cascade' })
      .notNull(),
    logDate: text('log_date').notNull(),
    completed: boolean('completed').notNull().default(true),
    note: text('note').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [uniqueIndex('habit_log_unique_idx').on(table.habitId, table.logDate)]
);

export const learningTopics = pgTable(
  'learning_topics',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    track: text('track').notNull(),
    status: text('status').notNull().default('Not Started'),
    progressPercent: integer('progress_percent').notNull().default(0),
    notes: text('notes').notNull().default(''),
    resources: jsonb('resources').$type<LearningResource[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [uniqueIndex('learning_user_topic_idx').on(table.userId, table.name)]
);

export const books = pgTable('books', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  author: text('author').notNull().default(''),
  category: text('category').notNull().default('Technical'),
  totalPages: integer('total_pages').notNull().default(100),
  currentPage: integer('current_page').notNull().default(0),
  status: text('status').notNull().default('reading'),
  keyTakeaways: text('key_takeaways').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const journalEntries = pgTable('journal_entries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  entryDate: text('entry_date').notNull(),
  entryType: text('entry_type').notNull().default('reflection'),
  title: text('title').notNull(),
  content: text('content').notNull(),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const opportunities = pgTable('opportunities', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  organization: text('organization').notNull().default(''),
  link: text('link').notNull().default(''),
  deadline: text('deadline'),
  status: text('status').notNull().default('saved'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const weeklyReviews = pgTable(
  'weekly_reviews',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    weekStartDate: text('week_start_date').notNull(),
    weekEndDate: text('week_end_date').notNull(),
    nextWeekPriorities: jsonb('next_week_priorities').$type<string[]>().notNull().default([]),
    reflections: jsonb('reflections').$type<Record<string, string>>().notNull().default({}),
    summaryNote: text('summary_note').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [uniqueIndex('weekly_review_user_week_idx').on(table.userId, table.weekStartDate)]
);

export const usersRelations = relations(users, ({ many }) => ({
  roadmapPhases: many(roadmapPhases),
  tasks: many(tasks),
  fypItems: many(fypItems),
  habits: many(habits),
  habitLogs: many(habitLogs),
  learningTopics: many(learningTopics),
  books: many(books),
  journalEntries: many(journalEntries),
  opportunities: many(opportunities),
  weeklyReviews: many(weeklyReviews),
}));

export const habitsRelations = relations(habits, ({ one, many }) => ({
  user: one(users, { fields: [habits.userId], references: [users.id] }),
  logs: many(habitLogs),
}));

export const habitLogsRelations = relations(habitLogs, ({ one }) => ({
  user: one(users, { fields: [habitLogs.userId], references: [users.id] }),
  habit: one(habits, { fields: [habitLogs.habitId], references: [habits.id] }),
}));

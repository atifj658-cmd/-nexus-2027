import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { and, asc, desc, eq, gte, lt, lte } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  books,
  fypItems,
  habitLogs,
  habits,
  journalEntries,
  learningTopics,
  opportunities,
  roadmapPhases,
  tasks,
  users,
  weeklyReviews,
} from './src/db/schema.ts';
import { generateDailyPlanForUser } from './src/db/seed.ts';
import { type AuthRequest, requireAuth } from './src/middleware/auth.ts';
import {
  addDaysToDateStr,
  getKarachiDateString,
  getKarachiMonthKey,
  getKarachiWeekRange,
} from './src/shared/karachiTime.ts';
import {
  isSafeHttpUrl,
  LEARNING_STATUSES,
  OPPORTUNITY_STATUSES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from './src/shared/constants.ts';

const app = express();
const PORT = Number.parseInt(process.env.PORT || '3000', 10);

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

function parseId(raw: string): number | null {
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function isValidDateStr(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timezone: 'Asia/Karachi', today: getKarachiDateString() });
});

// Profile & Settings
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json({ user: req.dbUser });
  } catch (error) {
    console.error('GET /api/me failed:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const { displayName, dailyMission, themePreference, dailyCapacityMinutes } = req.body ?? {};
    const updates: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };

    if (typeof displayName === 'string') {
      updates.displayName = displayName.trim().slice(0, 80);
    }
    if (typeof dailyMission === 'string' && dailyMission.trim().length > 0) {
      updates.dailyMission = dailyMission.trim().slice(0, 280);
    }
    if (themePreference === 'dark' || themePreference === 'light') {
      updates.themePreference = themePreference;
    }
    if (
      typeof dailyCapacityMinutes === 'number' &&
      Number.isFinite(dailyCapacityMinutes) &&
      dailyCapacityMinutes >= 60 &&
      dailyCapacityMinutes <= 600
    ) {
      updates.dailyCapacityMinutes = Math.round(dailyCapacityMinutes);
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, user.id))
      .returning();

    res.json({ user: updated });
  } catch (error) {
    console.error('PATCH /api/me failed:', error);
    res.status(500).json({ error: 'Failed to update profile settings.' });
  }
});

// Dashboard Aggregate
app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const today = getKarachiDateString();
    const monthKey = getKarachiMonthKey();
    const { weekStartDate, weekEndDate, days } = getKarachiWeekRange(0);

    const [
      todayTasks,
      carryoverPending,
      weekTasks,
      userPhases,
      userHabits,
      weekHabitLogs,
      userFyp,
      userOpps,
      userTopics,
    ] = await Promise.all([
      db
        .select()
        .from(tasks)
        .where(and(eq(tasks.userId, userId), eq(tasks.plannedDate, today)))
        .orderBy(asc(tasks.id)),
      db
        .select()
        .from(tasks)
        .where(and(eq(tasks.userId, userId), lt(tasks.plannedDate, today), eq(tasks.status, 'pending')))
        .orderBy(desc(tasks.plannedDate)),
      db
        .select()
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, userId),
            gte(tasks.plannedDate, weekStartDate),
            lte(tasks.plannedDate, weekEndDate)
          )
        ),
      db
        .select()
        .from(roadmapPhases)
        .where(eq(roadmapPhases.userId, userId))
        .orderBy(asc(roadmapPhases.sortOrder)),
      db
        .select()
        .from(habits)
        .where(and(eq(habits.userId, userId), eq(habits.isActive, true)))
        .orderBy(asc(habits.sortOrder)),
      db
        .select()
        .from(habitLogs)
        .where(
          and(
            eq(habitLogs.userId, userId),
            gte(habitLogs.logDate, weekStartDate),
            lte(habitLogs.logDate, weekEndDate)
          )
        ),
      db.select().from(fypItems).where(eq(fypItems.userId, userId)),
      db.select().from(opportunities).where(eq(opportunities.userId, userId)),
      db.select().from(learningTopics).where(eq(learningTopics.userId, userId)),
    ]);

    const activePhase =
      userPhases.find((p) => p.monthKey === monthKey) ??
      userPhases.find((p) => p.status === 'active') ??
      userPhases[0] ??
      null;

    const upcomingDeadlines = [
      ...userFyp
        .filter((f) => f.deadline && f.status !== 'done')
        .map((f) => ({
          id: `fyp-${f.id}`,
          source: 'DocMind FYP',
          title: f.title,
          deadline: f.deadline!,
          status: f.status,
        })),
      ...userOpps
        .filter((o) => o.deadline && o.status !== 'archived')
        .map((o) => ({
          id: `opp-${o.id}`,
          source: o.kind,
          title: o.title,
          deadline: o.deadline!,
          status: o.status,
        })),
    ]
      .filter((d) => d.deadline >= today)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 6);

    const todayHabitIds = new Set(
      weekHabitLogs.filter((l) => l.logDate === today && l.completed).map((l) => l.habitId)
    );

    res.json({
      today,
      weekStartDate,
      weekEndDate,
      weekDays: days,
      user: req.dbUser,
      todayTasks,
      carryoverCount: carryoverPending.length,
      weekSummary: {
        totalTasks: weekTasks.filter((t) => t.status !== 'skipped').length,
        completedTasks: weekTasks.filter((t) => t.status === 'completed').length,
      },
      activePhase,
      habits: userHabits.map((h) => ({
        ...h,
        completedToday: todayHabitIds.has(h.id),
        weekCount: weekHabitLogs.filter((l) => l.habitId === h.id && l.completed).length,
      })),
      upcomingDeadlines,
      learningSummary: {
        total: userTopics.length,
        completed: userTopics.filter((t) => t.status === 'Completed').length,
        active: userTopics.filter((t) => t.status === 'Learning' || t.status === 'Practicing').length,
      },
      fypSummary: {
        total: userFyp.length,
        done: userFyp.filter((f) => f.status === 'done').length,
        blocked: userFyp.filter((f) => f.status === 'blocked').length,
      },
    });
  } catch (error) {
    console.error('GET /api/dashboard failed:', error);
    res.status(500).json({ error: 'Failed to load dashboard overview.' });
  }
});

// Tasks & Daily Planner
app.get('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const dateParam = typeof req.query.date === 'string' ? req.query.date : getKarachiDateString();
    if (!isValidDateStr(dateParam)) {
      res.status(400).json({ error: 'Invalid date parameter. Expected YYYY-MM-DD.' });
      return;
    }

    const rows = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.plannedDate, dateParam)))
      .orderBy(asc(tasks.id));

    res.json({ date: dateParam, tasks: rows });
  } catch (error) {
    console.error('GET /api/tasks failed:', error);
    res.status(500).json({ error: 'Failed to load tasks.' });
  }
});

app.get('/api/tasks/carryover-candidates', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const today = getKarachiDateString();

    const rows = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, userId), lt(tasks.plannedDate, today), eq(tasks.status, 'pending')))
      .orderBy(desc(tasks.plannedDate), asc(tasks.id));

    res.json({ today, candidates: rows });
  } catch (error) {
    console.error('GET /api/tasks/carryover-candidates failed:', error);
    res.status(500).json({ error: 'Failed to load incomplete past tasks.' });
  }
});

app.post('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }

    const plannedDate = isValidDateStr(body.plannedDate) ? body.plannedDate : getKarachiDateString();
    const category = TASK_CATEGORIES.includes(body.category)
      ? body.category
      : 'Career & Programming';
    const priority = TASK_PRIORITIES.includes(body.priority) ? body.priority : 'medium';
    const estimatedMinutes =
      typeof body.estimatedMinutes === 'number' && Number.isFinite(body.estimatedMinutes)
        ? Math.min(240, Math.max(5, Math.round(body.estimatedMinutes)))
        : 30;

    const [created] = await db
      .insert(tasks)
      .values({
        userId,
        plannedDate,
        originalDate: plannedDate,
        category,
        title: title.slice(0, 180),
        description: typeof body.description === 'string' ? body.description.trim().slice(0, 600) : '',
        reason: typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '',
        expectedOutcome:
          typeof body.expectedOutcome === 'string' ? body.expectedOutcome.trim().slice(0, 300) : '',
        estimatedMinutes,
        priority,
        status: 'pending',
        roadmapMonthKey: plannedDate.slice(0, 7),
        isGenerated: false,
      })
      .returning();

    res.status(201).json({ task: created });
  } catch (error) {
    console.error('POST /api/tasks failed:', error);
    res.status(500).json({ error: 'Failed to create task.' });
  }
});

app.post('/api/tasks/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const targetDate = isValidDateStr(req.body?.date) ? req.body.date : getKarachiDateString();
    const result = await generateDailyPlanForUser(
      user.id,
      targetDate,
      user.dailyCapacityMinutes || 240
    );
    res.json(result);
  } catch (error) {
    console.error('POST /api/tasks/generate failed:', error);
    res.status(500).json({ error: 'Failed to generate daily plan.' });
  }
});

app.post('/api/tasks/carryover', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const { taskId, action, targetDate } = req.body ?? {};
    const id = typeof taskId === 'number' ? taskId : parseId(String(taskId ?? ''));
    if (!id) {
      res.status(400).json({ error: 'Valid taskId is required.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    if (action === 'dismiss') {
      const [updated] = await db
        .update(tasks)
        .set({ status: 'skipped', updatedAt: new Date() })
        .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
        .returning();
      res.json({ task: updated });
      return;
    }

    const nextDate = isValidDateStr(targetDate) ? targetDate : getKarachiDateString();
    const [updated] = await db
      .update(tasks)
      .set({
        plannedDate: nextDate,
        status: 'pending',
        updatedAt: new Date(),
      })
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning();

    res.json({ task: updated });
  } catch (error) {
    console.error('POST /api/tasks/carryover failed:', error);
    res.status(500).json({ error: 'Failed to process task carryover.' });
  }
});

app.patch('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid task ID.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    const body = req.body ?? {};
    const updates: Partial<typeof tasks.$inferInsert> = { updatedAt: new Date() };

    if (typeof body.title === 'string' && body.title.trim()) {
      updates.title = body.title.trim().slice(0, 180);
    }
    if (typeof body.description === 'string') {
      updates.description = body.description.trim().slice(0, 600);
    }
    if (typeof body.reason === 'string') {
      updates.reason = body.reason.trim().slice(0, 300);
    }
    if (typeof body.expectedOutcome === 'string') {
      updates.expectedOutcome = body.expectedOutcome.trim().slice(0, 300);
    }
    if (TASK_CATEGORIES.includes(body.category)) {
      updates.category = body.category;
    }
    if (TASK_PRIORITIES.includes(body.priority)) {
      updates.priority = body.priority;
    }
    if (
      typeof body.estimatedMinutes === 'number' &&
      Number.isFinite(body.estimatedMinutes)
    ) {
      updates.estimatedMinutes = Math.min(240, Math.max(5, Math.round(body.estimatedMinutes)));
    }
    if (isValidDateStr(body.plannedDate)) {
      updates.plannedDate = body.plannedDate;
      updates.roadmapMonthKey = body.plannedDate.slice(0, 7);
    }
    if (TASK_STATUSES.includes(body.status)) {
      updates.status = body.status;
      updates.completedAt = body.status === 'completed' ? new Date() : null;
    }

    const [updated] = await db
      .update(tasks)
      .set(updates)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning();

    res.json({ task: updated });
  } catch (error) {
    console.error('PATCH /api/tasks/:id failed:', error);
    res.status(500).json({ error: 'Failed to update task.' });
  }
});

app.delete('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid task ID.' });
      return;
    }

    const deleted = await db
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning({ id: tasks.id });

    if (deleted.length === 0) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    console.error('DELETE /api/tasks/:id failed:', error);
    res.status(500).json({ error: 'Failed to delete task.' });
  }
});

// 2027 Roadmap
app.get('/api/roadmap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const phases = await db
      .select()
      .from(roadmapPhases)
      .where(eq(roadmapPhases.userId, userId))
      .orderBy(asc(roadmapPhases.sortOrder));
    res.json({ phases });
  } catch (error) {
    console.error('GET /api/roadmap failed:', error);
    res.status(500).json({ error: 'Failed to load 2027 roadmap.' });
  }
});

app.patch('/api/roadmap/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid roadmap phase ID.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(roadmapPhases)
      .where(and(eq(roadmapPhases.id, id), eq(roadmapPhases.userId, userId)))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Roadmap phase not found.' });
      return;
    }

    const body = req.body ?? {};
    const updates: Partial<typeof roadmapPhases.$inferInsert> = { updatedAt: new Date() };

    if (typeof body.title === 'string' && body.title.trim()) {
      updates.title = body.title.trim().slice(0, 180);
    }
    if (typeof body.focusSummary === 'string') {
      updates.focusSummary = body.focusSummary.trim().slice(0, 600);
    }
    if (body.status === 'active' || body.status === 'upcoming' || body.status === 'completed') {
      updates.status = body.status;
    }
    if (Array.isArray(body.quarterlyObjectives)) {
      updates.quarterlyObjectives = body.quarterlyObjectives
        .filter((o: unknown): o is string => typeof o === 'string' && o.trim().length > 0)
        .map((o: string) => o.trim().slice(0, 220));
    }
    if (Array.isArray(body.milestones)) {
      updates.milestones = body.milestones
        .filter((m: unknown) => m && typeof m === 'object' && typeof (m as { title?: unknown }).title === 'string')
        .map((m: { id?: string; title: string; completed?: boolean; category?: string }, i: number) => ({
          id: typeof m.id === 'string' && m.id ? m.id : `ms-${Date.now()}-${i}`,
          title: m.title.trim().slice(0, 200),
          completed: Boolean(m.completed),
          category: typeof m.category === 'string' && m.category ? m.category : 'Career & Programming',
        }));
    }

    const [updated] = await db
      .update(roadmapPhases)
      .set(updates)
      .where(and(eq(roadmapPhases.id, id), eq(roadmapPhases.userId, userId)))
      .returning();

    res.json({ phase: updated });
  } catch (error) {
    console.error('PATCH /api/roadmap/:id failed:', error);
    res.status(500).json({ error: 'Failed to update roadmap phase.' });
  }
});

// FYP Tracker (DocMind)
app.get('/api/fyp', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const items = await db
      .select()
      .from(fypItems)
      .where(eq(fypItems.userId, userId))
      .orderBy(asc(fypItems.id));
    res.json({ items });
  } catch (error) {
    console.error('GET /api/fyp failed:', error);
    res.status(500).json({ error: 'Failed to load DocMind FYP items.' });
  }
});

app.post('/api/fyp', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Title is required.' });
      return;
    }

    const phase = ['frontend', 'backend', 'database', 'ai_rag'].includes(body.phase)
      ? body.phase
      : 'frontend';
    const itemType = ['milestone', 'task', 'blocker', 'note'].includes(body.itemType)
      ? body.itemType
      : 'task';
    const status = ['todo', 'in_progress', 'blocked', 'done'].includes(body.status)
      ? body.status
      : 'todo';

    const [created] = await db
      .insert(fypItems)
      .values({
        userId,
        phase,
        itemType,
        title: title.slice(0, 180),
        details: typeof body.details === 'string' ? body.details.trim().slice(0, 1000) : '',
        deadline: isValidDateStr(body.deadline) ? body.deadline : null,
        status,
        progressPercent:
          typeof body.progressPercent === 'number' && Number.isFinite(body.progressPercent)
            ? Math.min(100, Math.max(0, Math.round(body.progressPercent)))
            : status === 'done'
              ? 100
              : 0,
      })
      .returning();

    res.status(201).json({ item: created });
  } catch (error) {
    console.error('POST /api/fyp failed:', error);
    res.status(500).json({ error: 'Failed to create FYP item.' });
  }
});

app.patch('/api/fyp/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid FYP item ID.' });
      return;
    }

    const body = req.body ?? {};
    const updates: Partial<typeof fypItems.$inferInsert> = { updatedAt: new Date() };

    if (typeof body.title === 'string' && body.title.trim()) updates.title = body.title.trim().slice(0, 180);
    if (typeof body.details === 'string') updates.details = body.details.trim().slice(0, 1000);
    if (['frontend', 'backend', 'database', 'ai_rag'].includes(body.phase)) updates.phase = body.phase;
    if (['milestone', 'task', 'blocker', 'note'].includes(body.itemType)) updates.itemType = body.itemType;
    if (body.deadline === null || body.deadline === '') {
      updates.deadline = null;
    } else if (isValidDateStr(body.deadline)) {
      updates.deadline = body.deadline;
    }
    if (['todo', 'in_progress', 'blocked', 'done'].includes(body.status)) {
      updates.status = body.status;
      if (body.status === 'done' && body.progressPercent === undefined) {
        updates.progressPercent = 100;
      }
    }
    if (typeof body.progressPercent === 'number' && Number.isFinite(body.progressPercent)) {
      updates.progressPercent = Math.min(100, Math.max(0, Math.round(body.progressPercent)));
    }

    const [updated] = await db
      .update(fypItems)
      .set(updates)
      .where(and(eq(fypItems.id, id), eq(fypItems.userId, userId)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'FYP item not found.' });
      return;
    }
    res.json({ item: updated });
  } catch (error) {
    console.error('PATCH /api/fyp/:id failed:', error);
    res.status(500).json({ error: 'Failed to update FYP item.' });
  }
});

app.delete('/api/fyp/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid FYP item ID.' });
      return;
    }

    const deleted = await db
      .delete(fypItems)
      .where(and(eq(fypItems.id, id), eq(fypItems.userId, userId)))
      .returning({ id: fypItems.id });

    if (deleted.length === 0) {
      res.status(404).json({ error: 'FYP item not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    console.error('DELETE /api/fyp/:id failed:', error);
    res.status(500).json({ error: 'Failed to delete FYP item.' });
  }
});

// Habit Tracker
app.get('/api/habits', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const today = getKarachiDateString();
    const { weekStartDate, weekEndDate, days: weekDays } = getKarachiWeekRange(0);
    const lookbackStart = addDaysToDateStr(today, -13);

    const [userHabits, logs] = await Promise.all([
      db
        .select()
        .from(habits)
        .where(and(eq(habits.userId, userId), eq(habits.isActive, true)))
        .orderBy(asc(habits.sortOrder)),
      db
        .select()
        .from(habitLogs)
        .where(
          and(
            eq(habitLogs.userId, userId),
            gte(habitLogs.logDate, lookbackStart),
            lte(habitLogs.logDate, weekEndDate)
          )
        ),
    ]);

    res.json({
      today,
      weekStartDate,
      weekEndDate,
      weekDays,
      habits: userHabits,
      logs,
    });
  } catch (error) {
    console.error('GET /api/habits failed:', error);
    res.status(500).json({ error: 'Failed to load habits.' });
  }
});

app.post('/api/habits/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const { habitId, logDate } = req.body ?? {};
    const parsedHabitId = typeof habitId === 'number' ? habitId : parseId(String(habitId ?? ''));
    if (!parsedHabitId || !isValidDateStr(logDate)) {
      res.status(400).json({ error: 'Valid habitId and logDate (YYYY-MM-DD) are required.' });
      return;
    }

    const [ownedHabit] = await db
      .select()
      .from(habits)
      .where(and(eq(habits.id, parsedHabitId), eq(habits.userId, userId)))
      .limit(1);

    if (!ownedHabit) {
      res.status(404).json({ error: 'Habit not found.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(habitLogs)
      .where(and(eq(habitLogs.habitId, parsedHabitId), eq(habitLogs.logDate, logDate)))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(habitLogs)
        .set({ completed: !existing.completed })
        .where(eq(habitLogs.id, existing.id))
        .returning();
      res.json({ log: updated });
      return;
    }

    const [inserted] = await db
      .insert(habitLogs)
      .values({
        userId,
        habitId: parsedHabitId,
        logDate,
        completed: true,
      })
      .returning();

    res.json({ log: inserted });
  } catch (error) {
    console.error('POST /api/habits/toggle failed:', error);
    res.status(500).json({ error: 'Failed to toggle habit completion.' });
  }
});

// Learning Tracker
app.get('/api/learning', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const topics = await db
      .select()
      .from(learningTopics)
      .where(eq(learningTopics.userId, userId))
      .orderBy(asc(learningTopics.sortOrder), asc(learningTopics.id));
    res.json({ topics });
  } catch (error) {
    console.error('GET /api/learning failed:', error);
    res.status(500).json({ error: 'Failed to load learning topics.' });
  }
});

app.post('/api/learning', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Topic name is required.' });
      return;
    }
    const status = LEARNING_STATUSES.includes(body.status) ? body.status : 'Not Started';

    const [created] = await db
      .insert(learningTopics)
      .values({
        userId,
        name: name.slice(0, 80),
        track: typeof body.track === 'string' && body.track.trim() ? body.track.trim().slice(0, 60) : 'Custom',
        status,
        progressPercent: status === 'Completed' ? 100 : 0,
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 1500) : '',
        resources: [],
        sortOrder: 99,
      })
      .returning();

    res.status(201).json({ topic: created });
  } catch (error) {
    console.error('POST /api/learning failed:', error);
    res.status(500).json({ error: 'Failed to add learning topic.' });
  }
});

app.patch('/api/learning/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid topic ID.' });
      return;
    }

    const body = req.body ?? {};
    const updates: Partial<typeof learningTopics.$inferInsert> = { updatedAt: new Date() };

    if (LEARNING_STATUSES.includes(body.status)) {
      updates.status = body.status;
      if (body.status === 'Completed' && body.progressPercent === undefined) {
        updates.progressPercent = 100;
      } else if (body.status === 'Not Started' && body.progressPercent === undefined) {
        updates.progressPercent = 0;
      }
    }
    if (typeof body.progressPercent === 'number' && Number.isFinite(body.progressPercent)) {
      updates.progressPercent = Math.min(100, Math.max(0, Math.round(body.progressPercent)));
    }
    if (typeof body.notes === 'string') {
      updates.notes = body.notes.slice(0, 2500);
    }
    if (Array.isArray(body.resources)) {
      updates.resources = body.resources
        .filter(
          (r: unknown) =>
            r &&
            typeof r === 'object' &&
            typeof (r as { title?: unknown }).title === 'string' &&
            typeof (r as { url?: unknown }).url === 'string' &&
            isSafeHttpUrl((r as { url: string }).url)
        )
        .map((r: { title: string; url: string }) => ({
          title: r.title.trim().slice(0, 120),
          url: r.url.trim().slice(0, 500),
        }));
    }

    const [updated] = await db
      .update(learningTopics)
      .set(updates)
      .where(and(eq(learningTopics.id, id), eq(learningTopics.userId, userId)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Learning topic not found.' });
      return;
    }
    res.json({ topic: updated });
  } catch (error) {
    console.error('PATCH /api/learning/:id failed:', error);
    res.status(500).json({ error: 'Failed to update learning topic.' });
  }
});

// Reading & Journal
app.get('/api/books', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const rows = await db
      .select()
      .from(books)
      .where(eq(books.userId, userId))
      .orderBy(desc(books.updatedAt));
    res.json({ books: rows });
  } catch (error) {
    console.error('GET /api/books failed:', error);
    res.status(500).json({ error: 'Failed to load reading list.' });
  }
});

app.post('/api/books', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Book title is required.' });
      return;
    }
    const totalPages =
      typeof body.totalPages === 'number' && Number.isFinite(body.totalPages) && body.totalPages > 0
        ? Math.round(body.totalPages)
        : 200;
    const currentPage =
      typeof body.currentPage === 'number' && Number.isFinite(body.currentPage)
        ? Math.min(totalPages, Math.max(0, Math.round(body.currentPage)))
        : 0;
    const status = ['want_to_read', 'reading', 'completed'].includes(body.status)
      ? body.status
      : currentPage >= totalPages
        ? 'completed'
        : 'reading';

    const [created] = await db
      .insert(books)
      .values({
        userId,
        title: title.slice(0, 180),
        author: typeof body.author === 'string' ? body.author.trim().slice(0, 120) : '',
        category: typeof body.category === 'string' ? body.category.trim().slice(0, 60) : 'Technical',
        totalPages,
        currentPage,
        status,
        keyTakeaways: typeof body.keyTakeaways === 'string' ? body.keyTakeaways.trim().slice(0, 2000) : '',
      })
      .returning();

    res.status(201).json({ book: created });
  } catch (error) {
    console.error('POST /api/books failed:', error);
    res.status(500).json({ error: 'Failed to add book.' });
  }
});

app.patch('/api/books/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid book ID.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(books)
      .where(and(eq(books.id, id), eq(books.userId, userId)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }

    const body = req.body ?? {};
    const totalPages =
      typeof body.totalPages === 'number' && Number.isFinite(body.totalPages) && body.totalPages > 0
        ? Math.round(body.totalPages)
        : existing.totalPages;
    const currentPage =
      typeof body.currentPage === 'number' && Number.isFinite(body.currentPage)
        ? Math.min(totalPages, Math.max(0, Math.round(body.currentPage)))
        : existing.currentPage;

    const status = ['want_to_read', 'reading', 'completed'].includes(body.status)
      ? body.status
      : currentPage >= totalPages
        ? 'completed'
        : existing.status;

    const [updated] = await db
      .update(books)
      .set({
        totalPages,
        currentPage,
        status,
        keyTakeaways:
          typeof body.keyTakeaways === 'string'
            ? body.keyTakeaways.slice(0, 2000)
            : existing.keyTakeaways,
        updatedAt: new Date(),
      })
      .where(and(eq(books.id, id), eq(books.userId, userId)))
      .returning();

    res.json({ book: updated });
  } catch (error) {
    console.error('PATCH /api/books/:id failed:', error);
    res.status(500).json({ error: 'Failed to update book.' });
  }
});

app.delete('/api/books/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid book ID.' });
      return;
    }
    const deleted = await db
      .delete(books)
      .where(and(eq(books.id, id), eq(books.userId, userId)))
      .returning({ id: books.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    console.error('DELETE /api/books/:id failed:', error);
    res.status(500).json({ error: 'Failed to delete book.' });
  }
});

app.get('/api/journal', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const rows = await db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.userId, userId))
      .orderBy(desc(journalEntries.entryDate), desc(journalEntries.id));
    res.json({ entries: rows });
  } catch (error) {
    console.error('GET /api/journal failed:', error);
    res.status(500).json({ error: 'Failed to load journal entries.' });
  }
});

app.post('/api/journal', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    if (!title || !content) {
      res.status(400).json({ error: 'Title and content are required.' });
      return;
    }

    const entryType = ['reflection', 'technical_note', 'weekly_note'].includes(body.entryType)
      ? body.entryType
      : 'reflection';

    const tags = Array.isArray(body.tags)
      ? body.tags
          .filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0)
          .map((t: string) => t.trim().slice(0, 32))
      : [];

    const [created] = await db
      .insert(journalEntries)
      .values({
        userId,
        entryDate: isValidDateStr(body.entryDate) ? body.entryDate : getKarachiDateString(),
        entryType,
        title: title.slice(0, 180),
        content: content.slice(0, 6000),
        tags,
      })
      .returning();

    res.status(201).json({ entry: created });
  } catch (error) {
    console.error('POST /api/journal failed:', error);
    res.status(500).json({ error: 'Failed to save journal entry.' });
  }
});

app.delete('/api/journal/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid entry ID.' });
      return;
    }
    const deleted = await db
      .delete(journalEntries)
      .where(and(eq(journalEntries.id, id), eq(journalEntries.userId, userId)))
      .returning({ id: journalEntries.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Journal entry not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    console.error('DELETE /api/journal/:id failed:', error);
    res.status(500).json({ error: 'Failed to delete journal entry.' });
  }
});

// Opportunity Hub
app.get('/api/opportunities', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const rows = await db
      .select()
      .from(opportunities)
      .where(eq(opportunities.userId, userId))
      .orderBy(desc(opportunities.updatedAt));
    res.json({ opportunities: rows });
  } catch (error) {
    console.error('GET /api/opportunities failed:', error);
    res.status(500).json({ error: 'Failed to load opportunities.' });
  }
});

app.post('/api/opportunities', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Title is required.' });
      return;
    }
    const link = typeof body.link === 'string' ? body.link.trim() : '';
    if (!isSafeHttpUrl(link)) {
      res.status(400).json({ error: 'Link must start with http:// or https://.' });
      return;
    }
    const kind = ['internship', 'job', 'hackathon', 'freelance', 'technology', 'product_idea'].includes(
      body.kind
    )
      ? body.kind
      : 'internship';
    const status = OPPORTUNITY_STATUSES.includes(body.status) ? body.status : 'saved';

    const [created] = await db
      .insert(opportunities)
      .values({
        userId,
        kind,
        title: title.slice(0, 180),
        organization:
          typeof body.organization === 'string' ? body.organization.trim().slice(0, 120) : '',
        link: link.slice(0, 500),
        deadline: isValidDateStr(body.deadline) ? body.deadline : null,
        status,
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 2000) : '',
      })
      .returning();

    res.status(201).json({ opportunity: created });
  } catch (error) {
    console.error('POST /api/opportunities failed:', error);
    res.status(500).json({ error: 'Failed to save opportunity.' });
  }
});

app.patch('/api/opportunities/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid opportunity ID.' });
      return;
    }

    const body = req.body ?? {};
    const updates: Partial<typeof opportunities.$inferInsert> = { updatedAt: new Date() };

    if (typeof body.title === 'string' && body.title.trim()) updates.title = body.title.trim().slice(0, 180);
    if (typeof body.organization === 'string') updates.organization = body.organization.trim().slice(0, 120);
    if (typeof body.notes === 'string') updates.notes = body.notes.trim().slice(0, 2000);
    if (OPPORTUNITY_STATUSES.includes(body.status)) updates.status = body.status;
    if (typeof body.link === 'string') {
      if (!isSafeHttpUrl(body.link)) {
        res.status(400).json({ error: 'Link must start with http:// or https://.' });
        return;
      }
      updates.link = body.link.trim().slice(0, 500);
    }
    if (body.deadline === null || body.deadline === '') {
      updates.deadline = null;
    } else if (isValidDateStr(body.deadline)) {
      updates.deadline = body.deadline;
    }

    const [updated] = await db
      .update(opportunities)
      .set(updates)
      .where(and(eq(opportunities.id, id), eq(opportunities.userId, userId)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }
    res.json({ opportunity: updated });
  } catch (error) {
    console.error('PATCH /api/opportunities/:id failed:', error);
    res.status(500).json({ error: 'Failed to update opportunity.' });
  }
});

app.delete('/api/opportunities/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid opportunity ID.' });
      return;
    }
    const deleted = await db
      .delete(opportunities)
      .where(and(eq(opportunities.id, id), eq(opportunities.userId, userId)))
      .returning({ id: opportunities.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    console.error('DELETE /api/opportunities/:id failed:', error);
    res.status(500).json({ error: 'Failed to delete opportunity.' });
  }
});

// Weekly Review
app.get('/api/weekly-review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const offsetRaw = Number.parseInt(String(req.query.offset ?? '0'), 10);
    const offset = Number.isFinite(offsetRaw) ? Math.max(-12, Math.min(4, offsetRaw)) : 0;
    const { weekStartDate, weekEndDate, days } = getKarachiWeekRange(offset);

    const [weekTasks, userTopics, userFyp, userHabits, weekHabitLogs, savedReview] =
      await Promise.all([
        db
          .select()
          .from(tasks)
          .where(
            and(
              eq(tasks.userId, userId),
              gte(tasks.plannedDate, weekStartDate),
              lte(tasks.plannedDate, weekEndDate)
            )
          )
          .orderBy(asc(tasks.plannedDate)),
        db.select().from(learningTopics).where(eq(learningTopics.userId, userId)),
        db.select().from(fypItems).where(eq(fypItems.userId, userId)),
        db
          .select()
          .from(habits)
          .where(and(eq(habits.userId, userId), eq(habits.isActive, true)))
          .orderBy(asc(habits.sortOrder)),
        db
          .select()
          .from(habitLogs)
          .where(
            and(
              eq(habitLogs.userId, userId),
              gte(habitLogs.logDate, weekStartDate),
              lte(habitLogs.logDate, weekEndDate)
            )
          ),
        db
          .select()
          .from(weeklyReviews)
          .where(
            and(
              eq(weeklyReviews.userId, userId),
              eq(weeklyReviews.weekStartDate, weekStartDate)
            )
          )
          .limit(1),
      ]);

    const completedTasks = weekTasks.filter((t) => t.status === 'completed');
    const missedTasks = weekTasks.filter((t) => t.status === 'pending' || t.status === 'carried_over');

    const habitConsistency = userHabits.map((h) => {
      const doneDays = weekHabitLogs.filter((l) => l.habitId === h.id && l.completed).length;
      return {
        id: h.id,
        name: h.name,
        category: h.category,
        targetPerWeek: h.targetPerWeek,
        completedDays: doneDays,
      };
    });

    res.json({
      weekStartDate,
      weekEndDate,
      days,
      completedTasks,
      missedTasks,
      learningStats: {
        total: userTopics.length,
        completed: userTopics.filter((t) => t.status === 'Completed').length,
        practicing: userTopics.filter((t) => t.status === 'Practicing').length,
        learning: userTopics.filter((t) => t.status === 'Learning').length,
      },
      fypStats: {
        total: userFyp.length,
        done: userFyp.filter((f) => f.status === 'done').length,
        inProgress: userFyp.filter((f) => f.status === 'in_progress').length,
        blocked: userFyp.filter((f) => f.status === 'blocked').length,
      },
      habitConsistency,
      review: savedReview[0] ?? {
        weekStartDate,
        weekEndDate,
        nextWeekPriorities: [],
        reflections: {},
        summaryNote: '',
      },
    });
  } catch (error) {
    console.error('GET /api/weekly-review failed:', error);
    res.status(500).json({ error: 'Failed to load weekly review.' });
  }
});

app.put('/api/weekly-review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const body = req.body ?? {};
    const weekStartDate = isValidDateStr(body.weekStartDate)
      ? body.weekStartDate
      : getKarachiWeekRange(0).weekStartDate;
    const weekEndDate = isValidDateStr(body.weekEndDate)
      ? body.weekEndDate
      : addDaysToDateStr(weekStartDate, 6);

    const nextWeekPriorities = Array.isArray(body.nextWeekPriorities)
      ? body.nextWeekPriorities
          .filter((p: unknown): p is string => typeof p === 'string' && p.trim().length > 0)
          .map((p: string) => p.trim().slice(0, 220))
      : [];

    const reflections: Record<string, string> = {};
    if (body.reflections && typeof body.reflections === 'object') {
      for (const [k, v] of Object.entries(body.reflections)) {
        if (typeof v === 'string') {
          reflections[k.slice(0, 40)] = v.slice(0, 3000);
        }
      }
    }

    const summaryNote = typeof body.summaryNote === 'string' ? body.summaryNote.slice(0, 3000) : '';

    const [saved] = await db
      .insert(weeklyReviews)
      .values({
        userId,
        weekStartDate,
        weekEndDate,
        nextWeekPriorities,
        reflections,
        summaryNote,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [weeklyReviews.userId, weeklyReviews.weekStartDate],
        set: {
          weekEndDate,
          nextWeekPriorities,
          reflections,
          summaryNote,
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({ review: saved });
  } catch (error) {
    console.error('PUT /api/weekly-review failed:', error);
    res.status(500).json({ error: 'Failed to save weekly review.' });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXUS 2027 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

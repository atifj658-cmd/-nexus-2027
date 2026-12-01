import { and, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  fypItems,
  habits,
  learningTopics,
  roadmapPhases,
  tasks,
  type RoadmapMilestone,
} from './schema.ts';
import { getKarachiDateString, getKarachiMonthKey } from '../shared/karachiTime.ts';

interface RoadmapSeedSpec {
  monthKey: string;
  monthLabel: string;
  quarterLabel: string;
  title: string;
  focusSummary: string;
  quarterlyObjectives: string[];
  milestones: RoadmapMilestone[];
}

const ROADMAP_SEED: RoadmapSeedSpec[] = [
  {
    monthKey: '2026-12',
    monthLabel: 'December 2026',
    quarterLabel: 'Prep · Q4 2026',
    title: 'JavaScript & React Consolidation + DocMind Frontend',
    focusSummary:
      'Strengthen core async JavaScript, React state architecture, and ship the core DocMind frontend workspace in custom CSS.',
    quarterlyObjectives: [
      'Master modern JS closures, promises, and immutable state patterns',
      'Complete DocMind multi-panel React + custom CSS frontend shell',
      'Establish non-negotiable daily Quran, prayer, sleep, and exercise rhythm',
    ],
    milestones: [
      { id: 'dec-1', title: 'Complete JS async/closures deep practice drills', completed: false, category: 'Career & Programming' },
      { id: 'dec-2', title: 'Build DocMind document upload, viewer, and notes UI', completed: false, category: 'DocMind FYP' },
      { id: 'dec-3', title: 'Stabilize 7-day habit baseline across Quran, Salah, and sleep', completed: false, category: 'Deen & Quran' },
    ],
  },
  {
    monthKey: '2027-01',
    monthLabel: 'January 2027',
    quarterLabel: 'Q1 2027',
    title: 'TypeScript, APIs, Python Fundamentals, SQL & DocMind Backend Plan',
    focusSummary:
      'Transition from plain JS to strict TypeScript, learn Python syntax & SQL fundamentals, and finalize the DocMind API contract.',
    quarterlyObjectives: [
      'Write type-safe React components and REST clients in TypeScript',
      'Build Python + SQL fluency for backend engineering',
      'Architect DocMind backend endpoints, auth, and ERD',
    ],
    milestones: [
      { id: 'jan-1', title: 'Convert core React utilities and forms to TypeScript', completed: false, category: 'Career & Programming' },
      { id: 'jan-2', title: 'Complete Python fundamentals & relational SQL joins/indexing', completed: false, category: 'Career & Programming' },
      { id: 'jan-3', title: 'Finalize DocMind API spec and PostgreSQL entity diagram', completed: false, category: 'DocMind FYP' },
    ],
  },
  {
    monthKey: '2027-02',
    monthLabel: 'February 2027',
    quarterLabel: 'Q1 2027',
    title: 'FastAPI, PostgreSQL, CRUD & Full-Stack Independence',
    focusSummary:
      'Build independent full-stack CRUD services using FastAPI and PostgreSQL, connecting frontend forms to persistent APIs.',
    quarterlyObjectives: [
      'Ship an independent FastAPI + PostgreSQL CRUD service',
      'Handle validation, error states, and JWT/session auth cleanly',
      'Connect React frontend directly to live REST endpoints',
    ],
    milestones: [
      { id: 'feb-1', title: 'Build a standalone FastAPI + PostgreSQL notes API with migrations', completed: false, category: 'Career & Programming' },
      { id: 'feb-2', title: 'Wire DocMind workspace auth & document metadata persistence', completed: false, category: 'DocMind FYP' },
      { id: 'feb-3', title: 'Solve 20 core DSA array/hash/string problems cleanly', completed: false, category: 'Career & Programming' },
    ],
  },
  {
    monthKey: '2027-03',
    monthLabel: 'March 2027',
    quarterLabel: 'Q1 2027',
    title: 'Full-Stack Engineering & DocMind Backend Core',
    focusSummary:
      'Implement DocMind file storage, document parsing pipeline, and robust backend error handling.',
    quarterlyObjectives: [
      'Deliver end-to-end document upload, parsing, and workspace state in DocMind',
      'Adopt clean backend repository/service layering',
      'Maintain steady technical writing and English articulation practice',
    ],
    milestones: [
      { id: 'mar-1', title: 'Implement DocMind PDF/text extraction & chunk metadata storage', completed: false, category: 'DocMind FYP' },
      { id: 'mar-2', title: 'Add role/ownership checks and structured API validation', completed: false, category: 'DocMind FYP' },
    ],
  },
  {
    monthKey: '2027-04',
    monthLabel: 'April 2027',
    quarterLabel: 'Q2 2027',
    title: 'Full-Stack Polish & Next.js Foundations',
    focusSummary:
      'Harden the DocMind full-stack architecture and expand frontend range with Next.js SSR and routing patterns.',
    quarterlyObjectives: [
      'Complete DocMind non-AI backend milestone ahead of AI integration',
      'Learn Next.js App Router, server/client boundaries, and data fetching',
      'Publish two concise technical build logs',
    ],
    milestones: [
      { id: 'apr-1', title: 'Complete DocMind full-stack integration tests & error recovery', completed: false, category: 'DocMind FYP' },
      { id: 'apr-2', title: 'Build a small Next.js + TypeScript showcase module', completed: false, category: 'Career & Programming' },
    ],
  },
  {
    monthKey: '2027-05',
    monthLabel: 'May 2027',
    quarterLabel: 'Q2 2027',
    title: 'AI Engineering & LLM APIs',
    focusSummary:
      'Master structured LLM API calls, streaming responses, tool calling, latency/cost control, and prompt engineering.',
    quarterlyObjectives: [
      'Integrate reliable LLM structured outputs and streaming into backend APIs',
      'Design clear system prompts and fallback handling',
      'Prototype DocMind summarization and Q&A endpoints',
    ],
    milestones: [
      { id: 'may-1', title: 'Build streaming LLM response endpoint with schema validation', completed: false, category: 'Career & Programming' },
      { id: 'may-2', title: 'Integrate DocMind document summary & citation prompt pipeline', completed: false, category: 'DocMind FYP' },
    ],
  },
  {
    monthKey: '2027-06',
    monthLabel: 'June 2027',
    quarterLabel: 'Q2 2027',
    title: 'RAG Architecture, Embeddings & Evaluation',
    focusSummary:
      'Implement semantic chunking, vector embeddings, hybrid retrieval, and measurable RAG evaluation metrics for DocMind.',
    quarterlyObjectives: [
      'Ship complete DocMind RAG pipeline with grounded citations',
      'Evaluate retrieval recall and hallucination rate with test datasets',
      'Document architecture trade-offs for FYP defense',
    ],
    milestones: [
      { id: 'jun-1', title: 'Implement embedding generation & vector similarity search in DocMind', completed: false, category: 'DocMind FYP' },
      { id: 'jun-2', title: 'Create 25-question RAG evaluation benchmark for DocMind accuracy', completed: false, category: 'DocMind FYP' },
    ],
  },
  {
    monthKey: '2027-07',
    monthLabel: 'July 2027',
    quarterLabel: 'Q3 2027',
    title: 'Advanced Projects & Automated Testing',
    focusSummary:
      'Raise engineering rigor with unit/integration testing, clean code refactoring, and a second portfolio-grade full-stack AI build.',
    quarterlyObjectives: [
      'Write automated pytest & Vitest suites for critical paths',
      'Build a secondary full-stack AI utility beyond DocMind',
      'Prepare FYP thesis documentation & architecture diagrams',
    ],
    milestones: [
      { id: 'jul-1', title: 'Achieve core test coverage across DocMind API and RAG logic', completed: false, category: 'DocMind FYP' },
      { id: 'jul-2', title: 'Start second AI-enabled full-stack portfolio project', completed: false, category: 'Career & Programming' },
    ],
  },
  {
    monthKey: '2027-08',
    monthLabel: 'August 2027',
    quarterLabel: 'Q3 2027',
    title: 'Docker, CI/CD & Production Deployment',
    focusSummary:
      'Containerize full-stack services with Docker, configure environment hygiene, and deploy live production demos.',
    quarterlyObjectives: [
      'Containerize React + FastAPI + PostgreSQL stacks with Docker Compose',
      'Set up GitHub Actions lint/test workflows',
      'Deploy DocMind & portfolio apps with monitoring',
    ],
    milestones: [
      { id: 'aug-1', title: 'Write multi-stage Dockerfiles & Compose stack for DocMind', completed: false, category: 'DocMind FYP' },
      { id: 'aug-2', title: 'Deploy live public demo with health checks and clean logs', completed: false, category: 'Career & Programming' },
    ],
  },
  {
    monthKey: '2027-09',
    monthLabel: 'September 2027',
    quarterLabel: 'Q3 2027',
    title: 'Open Source Contributions & Hackathons',
    focusSummary:
      'Contribute meaningful PRs to developer/AI repositories and compete in focused weekend hackathons.',
    quarterlyObjectives: [
      'Merge 2+ clean open-source pull requests with tests/docs',
      'Participate in 1 regional or global AI/full-stack hackathon',
      'Sharpen technical demo storytelling in English',
    ],
    milestones: [
      { id: 'sep-1', title: 'Submit and refine first open-source pull request', completed: false, category: 'Career & Programming' },
      { id: 'sep-2', title: 'Ship a working hackathon prototype and 2-minute demo video', completed: false, category: 'Market Research' },
    ],
  },
  {
    monthKey: '2027-10',
    monthLabel: 'October 2027',
    quarterLabel: 'Q4 2027',
    title: 'Networking & Independent Product Development',
    focusSummary:
      'Connect thoughtfully with engineers and founders while polishing an independent micro-product for real users.',
    quarterlyObjectives: [
      'Publish polished case studies on LinkedIn & GitHub',
      'Reach out to 15+ engineers/mentors with genuine project questions',
      'Gather real user feedback on DocMind or side product',
    ],
    milestones: [
      { id: 'oct-1', title: 'Publish DocMind engineering architecture case study', completed: false, category: 'Reading & Writing' },
      { id: 'oct-2', title: 'Conduct 5 user feedback sessions and iterate UI/UX', completed: false, category: 'Personal Development' },
    ],
  },
  {
    monthKey: '2027-11',
    monthLabel: 'November 2027',
    quarterLabel: 'Q4 2027',
    title: 'Portfolio, CV & Technical Interview Prep',
    focusSummary:
      'Package all 2027 work into a crisp engineering portfolio, ATS-clean CV, and focused DSA + system design mock interviews.',
    quarterlyObjectives: [
      'Finalize developer portfolio and 1-page full-stack AI CV',
      'Complete 4+ timed mock technical and behavioral interviews',
      'Audit GitHub READMEs, live links, and architecture diagrams',
    ],
    milestones: [
      { id: 'nov-1', title: 'Launch clean portfolio site featuring DocMind & full-stack builds', completed: false, category: 'Career & Programming' },
      { id: 'nov-2', title: 'Complete 4 full mock interviews in English', completed: false, category: 'English & Communication' },
    ],
  },
  {
    monthKey: '2027-12',
    monthLabel: 'December 2027',
    quarterLabel: 'Q4 2027',
    title: 'Internships, Junior Roles & 2028 Launchpad',
    focusSummary:
      'Execute disciplined applications for Full-Stack / AI Engineer internships and roles, while reflecting on the full 2027 journey.',
    quarterlyObjectives: [
      'Apply consistently with tailored outreach to target engineering teams',
      'Convert FYP defense & portfolio demos into interview leverage',
      'Complete full-year 2027 retrospective and 2028 career plan',
    ],
    milestones: [
      { id: 'dec27-1', title: 'Submit 20+ targeted, researched engineering applications', completed: false, category: 'Market Research' },
      { id: 'dec27-2', title: 'Deliver final DocMind FYP presentation & year-end review', completed: false, category: 'DocMind FYP' },
    ],
  },
];

const HABIT_SEED = [
  { slug: 'quran', name: 'Quran Study', category: 'Deen & Quran', targetPerWeek: 7, unitLabel: '15–20 min', sortOrder: 1 },
  { slug: 'prayers', name: 'Five Daily Prayers', category: 'Deen & Quran', targetPerWeek: 7, unitLabel: '5/5 Salah', sortOrder: 2 },
  { slug: 'exercise', name: 'Exercise', category: 'Health & Fitness', targetPerWeek: 5, unitLabel: '30 min', sortOrder: 3 },
  { slug: 'walking', name: 'Walking', category: 'Health & Fitness', targetPerWeek: 6, unitLabel: '30 min', sortOrder: 4 },
  { slug: 'reading', name: 'Reading', category: 'Reading & Writing', targetPerWeek: 6, unitLabel: '15–20 pages', sortOrder: 5 },
  { slug: 'writing', name: 'Writing', category: 'Reading & Writing', targetPerWeek: 4, unitLabel: 'note / log', sortOrder: 6 },
  { slug: 'english', name: 'English Practice', category: 'English & Communication', targetPerWeek: 5, unitLabel: '15 min speaking', sortOrder: 7 },
  { slug: 'sleep', name: 'Consistent Sleep', category: 'Health & Fitness', targetPerWeek: 7, unitLabel: '7+ hrs', sortOrder: 8 },
];

const LEARNING_SEED = [
  { name: 'JavaScript', track: 'Frontend', status: 'Learning', sortOrder: 1, notes: 'Focus on closures, event loop, promises, and array/object transformations.' },
  { name: 'React', track: 'Frontend', status: 'Learning', sortOrder: 2, notes: 'Component composition, custom hooks, state management, and performance.' },
  { name: 'TypeScript', track: 'Frontend', status: 'Not Started', sortOrder: 3, notes: 'Interfaces, union narrowing, generics, and typed API responses.' },
  { name: 'Next.js', track: 'Frontend', status: 'Not Started', sortOrder: 4, notes: 'App Router, server components, and SSR/SSG patterns.' },
  { name: 'Python', track: 'Backend', status: 'Not Started', sortOrder: 5, notes: 'Data structures, virtual environments, typing, and async I/O.' },
  { name: 'FastAPI', track: 'Backend', status: 'Not Started', sortOrder: 6, notes: 'Pydantic schemas, dependency injection, auth, and REST routers.' },
  { name: 'PostgreSQL', track: 'Data & Infra', status: 'Not Started', sortOrder: 7, notes: 'Relational schema design, joins, indexes, transactions, and pgvector.' },
  { name: 'DSA', track: 'CS Foundations', status: 'Not Started', sortOrder: 8, notes: 'Arrays, hash maps, trees, graphs, recursion, and interview clarity.' },
  { name: 'AI/LLMs', track: 'AI Engineering', status: 'Not Started', sortOrder: 9, notes: 'Structured outputs, streaming, tool calling, and evaluation.' },
  { name: 'RAG', track: 'AI Engineering', status: 'Not Started', sortOrder: 10, notes: 'Chunking strategies, embeddings, hybrid retrieval, and grounded citations.' },
  { name: 'Docker', track: 'Data & Infra', status: 'Not Started', sortOrder: 11, notes: 'Multi-stage Dockerfiles, Compose, and reproducible local stacks.' },
  { name: 'Git', track: 'Data & Infra', status: 'Learning', sortOrder: 12, notes: 'Clean branching, rebasing, commit hygiene, and PR reviews.' },
];

const FYP_SEED = [
  {
    phase: 'frontend',
    itemType: 'milestone',
    title: 'DocMind Workspace Shell & Document Sidebar',
    details: 'Responsive 3-pane layout in React + custom CSS with clean typography and keyboard-friendly navigation.',
    deadline: '2026-12-28',
    status: 'in_progress',
    progressPercent: 0,
  },
  {
    phase: 'frontend',
    itemType: 'task',
    title: 'Build Document Upload & Preview Panel',
    details: 'Support PDF/markdown selection, page indicator, and empty/loading states without layout shift.',
    deadline: '2026-12-20',
    status: 'todo',
    progressPercent: 0,
  },
  {
    phase: 'database',
    itemType: 'milestone',
    title: 'DocMind PostgreSQL ERD & Document Chunk Schema',
    details: 'Design tables for workspaces, documents, extracted sections, embeddings metadata, and chat citations.',
    deadline: '2027-01-25',
    status: 'todo',
    progressPercent: 0,
  },
  {
    phase: 'backend',
    itemType: 'milestone',
    title: 'FastAPI Ingestion & Auth API Contract',
    details: 'Define REST endpoints for document upload, status tracking, and workspace CRUD.',
    deadline: '2027-02-20',
    status: 'todo',
    progressPercent: 0,
  },
  {
    phase: 'ai_rag',
    itemType: 'milestone',
    title: 'Grounded Citation & RAG Retrieval Pipeline',
    details: 'Chunk uploaded documents with page anchors, compute embeddings, and evaluate answer faithfulness.',
    deadline: '2027-06-15',
    status: 'todo',
    progressPercent: 0,
  },
];

const seededUsers = new Set<number>();
const seedInFlight = new Map<number, Promise<void>>();

export async function ensureUserWorkspaceSeeded(userId: number): Promise<void> {
  if (seededUsers.has(userId)) {
    return;
  }

  const existingPromise = seedInFlight.get(userId);
  if (existingPromise) {
    return existingPromise;
  }

  const runSeed = async () => {
    try {
      const existingPhases = await db
        .select({ id: roadmapPhases.id })
        .from(roadmapPhases)
        .where(eq(roadmapPhases.userId, userId))
        .limit(1);

      if (existingPhases.length === 0) {
        const currentMonth = getKarachiMonthKey();
        await db
          .insert(roadmapPhases)
          .values(
            ROADMAP_SEED.map((item, idx) => ({
              userId,
              monthKey: item.monthKey,
              monthLabel: item.monthLabel,
              quarterLabel: item.quarterLabel,
              title: item.title,
              focusSummary: item.focusSummary,
              quarterlyObjectives: item.quarterlyObjectives,
              milestones: item.milestones,
              status: item.monthKey === currentMonth ? 'active' : 'upcoming',
              sortOrder: idx + 1,
            }))
          )
          .onConflictDoNothing();
      }

      const existingHabits = await db
        .select({ id: habits.id })
        .from(habits)
        .where(eq(habits.userId, userId))
        .limit(1);

      if (existingHabits.length === 0) {
        await db
          .insert(habits)
          .values(
            HABIT_SEED.map((h) => ({
              userId,
              ...h,
              isActive: true,
            }))
          )
          .onConflictDoNothing();
      }

      const existingTopics = await db
        .select({ id: learningTopics.id })
        .from(learningTopics)
        .where(eq(learningTopics.userId, userId))
        .limit(1);

      if (existingTopics.length === 0) {
        await db
          .insert(learningTopics)
          .values(
            LEARNING_SEED.map((t) => ({
              userId,
              name: t.name,
              track: t.track,
              status: t.status,
              progressPercent: 0,
              notes: t.notes,
              resources: [],
              sortOrder: t.sortOrder,
            }))
          )
          .onConflictDoNothing();
      }

      const existingFyp = await db
        .select({ id: fypItems.id })
        .from(fypItems)
        .where(eq(fypItems.userId, userId))
        .limit(1);

      if (existingFyp.length === 0) {
        await db.insert(fypItems).values(
          FYP_SEED.map((item) => ({
            userId,
            ...item,
          }))
        );
      }

      seededUsers.add(userId);
    } catch (error) {
      console.error('Error seeding user workspace:', error);
      throw new Error('Failed to initialize personal workspace.', { cause: error });
    } finally {
      seedInFlight.delete(userId);
    }
  };

  const promise = runSeed();
  seedInFlight.set(userId, promise);
  return promise;
}

interface PlanTemplate {
  category: string;
  title: string;
  description: string;
  reason: string;
  expectedOutcome: string;
  estimatedMinutes: number;
  priority: 'high' | 'medium' | 'low';
}

export async function generateDailyPlanForUser(
  userId: number,
  targetDate?: string,
  capacityMinutes = 240
) {
  const plannedDate = targetDate || getKarachiDateString();
  const monthKey = plannedDate.slice(0, 7);

  const [existingTasks, userPhases, pendingFyp] = await Promise.all([
    db
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.plannedDate, plannedDate))),
    db
      .select()
      .from(roadmapPhases)
      .where(eq(roadmapPhases.userId, userId)),
    db
      .select()
      .from(fypItems)
      .where(eq(fypItems.userId, userId)),
  ]);

  const activePhase =
    userPhases.find((p) => p.monthKey === monthKey) ??
    userPhases.find((p) => p.status === 'active') ??
    userPhases[0];

  const existingCategories = new Set(existingTasks.map((t) => t.category));
  const usedMinutes = existingTasks
    .filter((t) => t.status !== 'skipped')
    .reduce((sum, t) => sum + t.estimatedMinutes, 0);

  let remainingBudget = Math.max(0, capacityMinutes - usedMinutes);

  const nextFypItem = pendingFyp.find((f) => f.status !== 'done');
  const nextMilestone = activePhase?.milestones.find((m) => !m.completed);

  const dayIndex = Number.parseInt(plannedDate.slice(-2), 10) || 1;
  const rotatingGrowthSlots: PlanTemplate[] = [
    {
      category: 'Reading & Writing',
      title: 'Read 15 pages & summarize one engineering takeaway',
      description: 'Read intentionally without distractions and capture 3 concise bullet insights.',
      reason: 'Builds deep technical vocabulary and sharpens written synthesis.',
      expectedOutcome: 'One concise note logged in Reading & Journal.',
      estimatedMinutes: 25,
      priority: 'low',
    },
    {
      category: 'English & Communication',
      title: 'Speak aloud for 10 min explaining today’s code architecture',
      description: 'Record or practice explaining how your component or API handles state and errors.',
      reason: 'Prepares clear English technical articulation for FYP defense and interviews.',
      expectedOutcome: 'Crisper phrasing and higher spoken fluency.',
      estimatedMinutes: 20,
      priority: 'medium',
    },
    {
      category: 'Market Research',
      title: 'Review 2 Full-Stack / AI engineer job postings & note skill gaps',
      description: 'Inspect real requirements and save relevant opportunities in Opportunity Hub.',
      reason: 'Keeps 2027 learning tightly aligned with market demand.',
      expectedOutcome: 'Updated notes on skills or internships to target.',
      estimatedMinutes: 20,
      priority: 'low',
    },
    {
      category: 'Personal Development',
      title: 'Evening 10-minute workspace reset & tomorrow’s top 1 priority',
      description: 'Close open loops, reflect briefly, and confirm tomorrow starts smoothly.',
      reason: 'Protects mental clarity and prevents morning decision fatigue.',
      expectedOutcome: 'Calm closure and clear next-day intention.',
      estimatedMinutes: 15,
      priority: 'low',
    },
  ];

  const candidates: PlanTemplate[] = [
    {
      category: 'Career & Programming',
      title: nextMilestone
        ? `Roadmap Focus (${activePhase?.monthLabel ?? 'Current'}): ${nextMilestone.title}`
        : `Focused skill drill: ${activePhase?.title ?? 'JavaScript & React Consolidation'}`,
      description:
        activePhase?.focusSummary ||
        'Practice core engineering concepts directly aligned with this month’s 2027 roadmap.',
      reason: `Aligned with your ${activePhase?.monthLabel ?? 'current'} roadmap milestone without duplicating DocMind UI chores.`,
      expectedOutcome: 'Tangible code progress pushed or documented in Learning Tracker.',
      estimatedMinutes: 60,
      priority: 'high',
    },
    {
      category: 'DocMind FYP',
      title: nextFypItem
        ? `DocMind (${nextFypItem.phase.toUpperCase()}): ${nextFypItem.title}`
        : 'DocMind Workspace: Review active component edge cases',
      description:
        nextFypItem?.details ||
        'Advance one scoped DocMind deliverable with clean error and empty states.',
      reason: 'Balances steady FYP execution alongside independent full-stack study.',
      expectedOutcome: 'Measurable progress on a single DocMind milestone or blocker.',
      estimatedMinutes: 60,
      priority: 'high',
    },
    {
      category: 'Deen & Quran',
      title: 'Quran recitation with translation & mindful Salah focus',
      description: 'Dedicate 20 focused minutes to Quran reflection and protecting prayer times.',
      reason: 'Grounds the entire day with spiritual clarity and barakah.',
      expectedOutcome: 'Completed daily Quran session logged in Habit Tracker.',
      estimatedMinutes: 25,
      priority: 'high',
    },
    {
      category: 'Health & Fitness',
      title: '30-minute brisk walk or bodyweight strength session',
      description: 'Step away from screens for movement, hydration, and posture reset.',
      reason: 'Sustains cognitive stamina and healthy sleep cycles.',
      expectedOutcome: 'Refreshed energy for afternoon/evening focus.',
      estimatedMinutes: 30,
      priority: 'medium',
    },
    rotatingGrowthSlots[dayIndex % rotatingGrowthSlots.length],
    rotatingGrowthSlots[(dayIndex + 1) % rotatingGrowthSlots.length],
  ];

  const toInsert = [];
  for (const item of candidates) {
    if (existingCategories.has(item.category)) continue;
    if (remainingBudget < item.estimatedMinutes) continue;
    if (existingTasks.length + toInsert.length >= 6) break;

    toInsert.push({
      userId,
      plannedDate,
      originalDate: plannedDate,
      category: item.category,
      title: item.title,
      description: item.description,
      reason: item.reason,
      expectedOutcome: item.expectedOutcome,
      estimatedMinutes: item.estimatedMinutes,
      priority: item.priority,
      status: 'pending',
      roadmapMonthKey: activePhase?.monthKey ?? monthKey,
      isGenerated: true,
    });
    existingCategories.add(item.category);
    remainingBudget -= item.estimatedMinutes;
  }

  if (toInsert.length === 0) {
    return { created: [], skippedReason: 'Day already balanced within your daily capacity.' };
  }

  const inserted = await db.insert(tasks).values(toInsert).returning();
  return { created: inserted, skippedReason: null };
}

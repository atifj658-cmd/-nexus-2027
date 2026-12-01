export const TASK_CATEGORIES = [
  'Career & Programming',
  'DocMind FYP',
  'Deen & Quran',
  'Health & Fitness',
  'Reading & Writing',
  'English & Communication',
  'Market Research',
  'Personal Development',
] as const;

export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export const TASK_PRIORITIES = ['high', 'medium', 'low'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ['pending', 'completed', 'carried_over', 'skipped'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const FYP_PHASES = [
  { id: 'frontend', label: 'Frontend', subtitle: 'React workspace, custom CSS & document UI' },
  { id: 'backend', label: 'Backend', subtitle: 'FastAPI services, auth & document ingestion' },
  { id: 'database', label: 'Database', subtitle: 'PostgreSQL schema, indexing & persistence' },
  { id: 'ai_rag', label: 'AI & RAG', subtitle: 'Embeddings, chunking, retrieval & evaluation' },
] as const;

export type FypPhase = (typeof FYP_PHASES)[number]['id'];

export const LEARNING_STATUSES = ['Not Started', 'Learning', 'Practicing', 'Completed'] as const;
export type LearningStatus = (typeof LEARNING_STATUSES)[number];

export const OPPORTUNITY_KINDS = [
  { id: 'internship', label: 'Internship' },
  { id: 'job', label: 'Job' },
  { id: 'hackathon', label: 'Hackathon' },
  { id: 'freelance', label: 'Freelance' },
  { id: 'technology', label: 'Interesting Tech' },
  { id: 'product_idea', label: 'Product Idea' },
] as const;

export const OPPORTUNITY_STATUSES = [
  'saved',
  'exploring',
  'applied',
  'interviewing',
  'archived',
] as const;

export const WEEKLY_REFLECTION_QUESTIONS = [
  {
    key: 'wins',
    prompt: 'What were your most meaningful engineering, FYP, or personal wins this week?',
  },
  {
    key: 'bottleneck',
    prompt: 'Where did momentum slow down, and what caused unfinished or carried-over work?',
  },
  {
    key: 'deen_health',
    prompt: 'How consistent were your spiritual anchors (Quran, Salah) and physical energy?',
  },
  {
    key: 'adjustment',
    prompt: 'What single adjustment will make next week calmer, sharper, and more executable?',
  },
] as const;

export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

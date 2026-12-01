import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { WEEKLY_REFLECTION_QUESTIONS } from '../shared/constants';
import { formatShortDate } from '../shared/karachiTime';
import { TaskItem } from '../types/nexus';

interface WeeklyReviewPayload {
  weekStartDate: string;
  weekEndDate: string;
  completedTasks: TaskItem[];
  missedTasks: TaskItem[];
  learningStats: {
    total: number;
    completed: number;
    practicing: number;
    learning: number;
  };
  fypStats: {
    total: number;
    done: number;
    inProgress: number;
    blocked: number;
  };
  habitConsistency: Array<{
    id: number;
    name: string;
    category: string;
    targetPerWeek: number;
    completedDays: number;
  }>;
  review: {
    weekStartDate: string;
    weekEndDate: string;
    nextWeekPriorities: string[];
    reflections: Record<string, string>;
    summaryNote: string;
  };
}

export const WeeklyReviewView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [weekOffset, setWeekOffset] = useState(0);
  const [data, setData] = useState<WeeklyReviewPayload | null>(null);
  const [prioritiesText, setPrioritiesText] = useState('');
  const [reflections, setReflections] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReview = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    setSavedMessage(null);
    try {
      const payload = await apiRequest<WeeklyReviewPayload>(
        firebaseUser,
        `/api/weekly-review?offset=${weekOffset}`
      );
      setData(payload);
      setPrioritiesText((payload.review.nextWeekPriorities || []).join('\n'));
      setReflections(payload.review.reflections || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load weekly review.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, weekOffset]);

  useEffect(() => {
    loadReview();
  }, [loadReview]);

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !data) return;
    setSaving(true);
    setError(null);
    setSavedMessage(null);
    try {
      const priorities = prioritiesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      await apiRequest(firebaseUser, '/api/weekly-review', {
        method: 'PUT',
        body: JSON.stringify({
          weekStartDate: data.weekStartDate,
          weekEndDate: data.weekEndDate,
          nextWeekPriorities: priorities,
          reflections,
        }),
      });
      setSavedMessage('Weekly review saved to PostgreSQL.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save weekly review.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="content-container">
        <div className="panel">
          <div className="skeleton" style={{ height: 200 }} />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="content-container">
        <div className="banner banner-error">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadReview}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="content-container">
        <div className="panel">
          <div className="empty-state">
            <p>Unable to load Weekly Review right now.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={loadReview}>
              Reload Weekly Review
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="content-container">
      {error && (
        <div className="banner banner-error">
          <span>{error}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      {savedMessage && (
        <div className="banner">
          <span>{savedMessage}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSavedMessage(null)}>
            Close
          </button>
        </div>
      )}

      <div className="page-header">
        <div>
          <p className="page-kicker mono">
            {formatShortDate(data.weekStartDate)} – {formatShortDate(data.weekEndDate)} · PKT
          </p>
          <h1 className="page-title">Weekly Review</h1>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label="Previous week"
            onClick={() => setWeekOffset((w) => w - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setWeekOffset(0)}
          >
            Current Week
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next week"
            onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
            disabled={weekOffset >= 0}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid-4">
        <div className="kpi-card">
          <span className="kpi-label">Completed Tasks</span>
          <span className="kpi-value">{data.completedTasks.length}</span>
          <span className="kpi-meta">Delivered this week</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Unfinished Tasks</span>
          <span className="kpi-value">{data.missedTasks.length}</span>
          <span className="kpi-meta">Candidates for review</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Learning Stack</span>
          <span className="kpi-value">
            {data.learningStats.completed}/{data.learningStats.total}
          </span>
          <span className="kpi-meta tabular">
            {data.learningStats.learning + data.learningStats.practicing} actively in progress
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">DocMind FYP</span>
          <span className="kpi-value">
            {data.fypStats.done}/{data.fypStats.total}
          </span>
          <span className="kpi-meta tabular">
            {data.fypStats.inProgress} in progress · {data.fypStats.blocked} blocked
          </span>
        </div>
      </div>

      <div className="grid-2">
        {/* Completed vs Missed Tasks */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Task Execution Summary</h2>
              <p className="panel-subtitle">Actual completed and unfinished items from this week</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <p style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent-text)', marginBottom: 6 }}>
                Completed ({data.completedTasks.length})
              </p>
              {data.completedTasks.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                  No completed tasks recorded in this week window.
                </p>
              ) : (
                <div className="row-list">
                  {data.completedTasks.map((t) => (
                    <div key={t.id} className="row-item" style={{ padding: '7px 0' }}>
                      <span style={{ fontSize: '0.88rem' }}>{t.title}</span>
                      <span className="meta-line">{t.category}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--status-warning)', marginBottom: 6 }}>
                Unfinished / Pending ({data.missedTasks.length})
              </p>
              {data.missedTasks.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                  No unfinished tasks for this week.
                </p>
              ) : (
                <div className="row-list">
                  {data.missedTasks.map((t) => (
                    <div key={t.id} className="row-item" style={{ padding: '7px 0' }}>
                      <span style={{ fontSize: '0.88rem' }}>{t.title}</span>
                      <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {formatShortDate(t.plannedDate)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Habit Consistency */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Habit Consistency</h2>
              <p className="panel-subtitle">Progress snapshot for each core daily anchor</p>
            </div>
          </div>

          <div className="row-list">
            {data.habitConsistency.map((h) => {
              const pct = Math.min(100, Math.round((h.completedDays / h.targetPerWeek) * 100));
              return (
                <div key={h.id} className="row-item" style={{ flexDirection: 'column', gap: 6 }}>
                  <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 500, fontSize: '0.9rem' }}>{h.name}</span>
                    <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {h.completedDays}/{h.targetPerWeek} days
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Reflective Questions & Next Week Priorities */}
      <form className="panel" onSubmit={handleSaveReview} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="panel-title">Guided Weekly Reflection & Next Week Priorities</h2>
            <p className="panel-subtitle">Take 10 calm minutes to synthesize lessons and set direction</p>
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={16} />
            {saving ? 'Saving...' : 'Save Review'}
          </button>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="wr-priorities">
            Top Priorities for Next Week (one per line)
          </label>
          <textarea
            id="wr-priorities"
            className="textarea"
            value={prioritiesText}
            onChange={(e) => setPrioritiesText(e.target.value)}
            placeholder="1. Finish DocMind upload layout&#10;2. Complete 3 JS async exercises&#10;3. Protect Fajr + Quran habit"
          />
        </div>

        <div className="grid-2">
          {WEEKLY_REFLECTION_QUESTIONS.map((q) => (
            <div key={q.key} className="field">
              <label className="field-label" htmlFor={`wr-${q.key}`}>
                {q.prompt}
              </label>
              <textarea
                id={`wr-${q.key}`}
                className="textarea"
                style={{ minHeight: 100 }}
                value={reflections[q.key] ?? ''}
                onChange={(e) =>
                  setReflections((prev) => ({ ...prev, [q.key]: e.target.value }))
                }
                placeholder="Write your honest reflection..."
              />
            </div>
          ))}
        </div>
      </form>
    </div>
  );
};

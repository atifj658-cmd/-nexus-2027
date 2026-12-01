import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Check, Edit3, Plus, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import {
  formatKarachiDisplayDate,
  formatShortDate,
  getKarachiGreeting,
} from '../shared/karachiTime';
import { DashboardPayload, TaskItem } from '../types/nexus';

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { firebaseUser, profile, updateProfile } = useAuth();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingMission, setEditingMission] = useState(false);
  const [missionDraft, setMissionDraft] = useState('');
  const [savingMission, setSavingMission] = useState(false);
  const [generating, setGenerating] = useState(false);

  const fetchDashboard = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const payload = await apiRequest<DashboardPayload>(firebaseUser, '/api/dashboard');
      setData(payload);
      setMissionDraft(payload.user.dailyMission);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleSaveMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!missionDraft.trim()) return;
    setSavingMission(true);
    try {
      await updateProfile({ dailyMission: missionDraft.trim() });
      setEditingMission(false);
      await fetchDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update mission.');
    } finally {
      setSavingMission(false);
    }
  };

  const toggleTask = async (task: TaskItem) => {
    if (!firebaseUser) return;
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await apiRequest(firebaseUser, `/api/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await fetchDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update task.');
    }
  };

  const toggleHabit = async (habitId: number) => {
    if (!firebaseUser || !data) return;
    try {
      await apiRequest(firebaseUser, '/api/habits/toggle', {
        method: 'POST',
        body: JSON.stringify({ habitId, logDate: data.today }),
      });
      await fetchDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update habit.');
    }
  };

  const handleGenerateToday = async () => {
    if (!firebaseUser || !data) return;
    setGenerating(true);
    setError(null);
    try {
      await apiRequest(firebaseUser, '/api/tasks/generate', {
        method: 'POST',
        body: JSON.stringify({ date: data.today }),
      });
      await fetchDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate today’s plan.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="content-container">
        <div className="panel">
          <div className="skeleton" style={{ height: 28, width: '45%', marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 18, width: '75%' }} />
        </div>
        <div className="grid-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="kpi-card">
              <div className="skeleton" style={{ height: 14, width: '50%' }} />
              <div className="skeleton" style={{ height: 28, width: '40%' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="content-container">
        <div className="banner banner-error">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchDashboard}>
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
            <p>Unable to load Dashboard data right now.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={fetchDashboard}>
              Reload Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeTasks = data.todayTasks.filter((t) => t.status !== 'skipped');
  const completedTodayCount = activeTasks.filter((t) => t.status === 'completed').length;
  const todayPct =
    activeTasks.length > 0 ? Math.round((completedTodayCount / activeTasks.length) * 100) : 0;

  const habitsDoneToday = data.habits.filter((h) => h.completedToday).length;
  const weekPct =
    data.weekSummary.totalTasks > 0
      ? Math.round((data.weekSummary.completedTasks / data.weekSummary.totalTasks) * 100)
      : 0;

  const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const sortedTasks = [...activeTasks].sort((a, b) => {
    if (a.status === 'completed' && b.status !== 'completed') return 1;
    if (a.status !== 'completed' && b.status === 'completed') return -1;
    return (priorityOrder[a.priority] ?? 1) - (priorityOrder[b.priority] ?? 1);
  });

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

      <div className="page-header">
        <div>
          <p className="page-kicker mono">
            {formatKarachiDisplayDate(data.today)} · Pakistan Standard Time (PKT)
          </p>
          <h1 className="page-title">
            {getKarachiGreeting()}
            {profile?.displayName ? `, ${profile.displayName.split(' ')[0]}` : ''}
          </h1>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('planner')}
          >
            Open Daily Planner
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGenerateToday}
            disabled={generating}
          >
            <Sparkles size={16} />
            {generating ? 'Building Plan...' : 'Generate Roadmap Plan'}
          </button>
        </div>
      </div>

      {/* Daily Mission */}
      <section className="panel">
        <div className="panel-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="panel-title">Daily Mission</h2>
            <p className="panel-subtitle">Your single guiding intention for today</p>
          </div>
          {!editingMission && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setMissionDraft(data.user.dailyMission);
                setEditingMission(true);
              }}
            >
              <Edit3 size={14} />
              Edit Mission
            </button>
          )}
        </div>

        {editingMission ? (
          <form onSubmit={handleSaveMission} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              type="text"
              className="input"
              style={{ flex: '1 1 320px' }}
              value={missionDraft}
              onChange={(e) => setMissionDraft(e.target.value)}
              maxLength={280}
              placeholder="Write today’s clear, achievable mission..."
            />
            <button type="submit" className="btn btn-primary" disabled={savingMission}>
              {savingMission ? 'Saving...' : 'Save'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditingMission(false)}
            >
              Cancel
            </button>
          </form>
        ) : (
          <p style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--text-primary)' }}>
            {data.user.dailyMission}
          </p>
        )}
      </section>

      {data.carryoverCount > 0 && (
        <div className="banner banner-warning">
          <span>
            You have <strong className="tabular">{data.carryoverCount}</strong> unfinished{' '}
            {data.carryoverCount === 1 ? 'task' : 'tasks'} from earlier days awaiting your review.
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate('planner')}
          >
            Review Carryover
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid-4">
        <div className="kpi-card">
          <span className="kpi-label">Daily Progress</span>
          <span className="kpi-value">
            {completedTodayCount}/{activeTasks.length}
          </span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${todayPct}%` }} />
          </div>
          <span className="kpi-meta tabular">{todayPct}% completed today</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Weekly Progress</span>
          <span className="kpi-value">
            {data.weekSummary.completedTasks}/{data.weekSummary.totalTasks}
          </span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${weekPct}%` }} />
          </div>
          <span className="kpi-meta tabular">
            {formatShortDate(data.weekStartDate)} – {formatShortDate(data.weekEndDate)}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Habits Today</span>
          <span className="kpi-value">
            {habitsDoneToday}/{data.habits.length}
          </span>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${
                  data.habits.length > 0
                    ? Math.round((habitsDoneToday / data.habits.length) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
          <span className="kpi-meta">Daily consistency anchors</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">DocMind FYP</span>
          <span className="kpi-value">
            {data.fypSummary.done}/{data.fypSummary.total}
          </span>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${
                  data.fypSummary.total > 0
                    ? Math.round((data.fypSummary.done / data.fypSummary.total) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
          <span className="kpi-meta tabular">
            {data.fypSummary.blocked > 0
              ? `${data.fypSummary.blocked} active blocker`
              : `${data.learningSummary.active} learning active`}
          </span>
        </div>
      </div>

      {/* Main 2-column Workspace */}
      <div className="grid-2">
        {/* Priority Tasks */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Today’s Priority Tasks</h2>
              <p className="panel-subtitle">Check off completed work or manage details in Planner</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('planner')}
            >
              <Plus size={14} />
              Manage
            </button>
          </div>

          {sortedTasks.length === 0 ? (
            <div className="empty-state">
              <p>No tasks scheduled for today yet.</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleGenerateToday}
                disabled={generating}
              >
                Generate Balanced Tasks
              </button>
            </div>
          ) : (
            <div className="row-list">
              {sortedTasks.slice(0, 6).map((task) => {
                const done = task.status === 'completed';
                return (
                  <div key={task.id} className="row-item">
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flex: 1 }}>
                      <button
                        type="button"
                        className={`check-btn ${done ? 'checked' : ''}`}
                        onClick={() => toggleTask(task)}
                        aria-label={`Mark ${task.title} as ${done ? 'pending' : 'completed'}`}
                      >
                        {done && <Check size={14} />}
                      </button>
                      <div style={{ minWidth: 0 }}>
                        <p
                          className={done ? 'task-title-done' : ''}
                          style={{ fontWeight: 500, fontSize: '0.93rem' }}
                        >
                          {task.title}
                        </p>
                        <div className="meta-line" style={{ marginTop: 4 }}>
                          <span>{task.category}</span>
                          <span className="meta-sep">·</span>
                          <span className="mono">{task.estimatedMinutes}m</span>
                          <span className="meta-sep">·</span>
                          <span className={`tone-${task.priority}`}>
                            {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Habits Check-in */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Daily Habits</h2>
              <p className="panel-subtitle">Steady presence over perfection</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('habits')}
            >
              Weekly Grid
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="row-list">
            {data.habits.map((habit) => (
              <div key={habit.id} className="row-item" style={{ alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <button
                    type="button"
                    className={`habit-cell-btn ${habit.completedToday ? 'done' : ''}`}
                    onClick={() => toggleHabit(habit.id)}
                    aria-label={`Toggle ${habit.name} for today`}
                  >
                    {habit.completedToday && <Check size={15} />}
                  </button>
                  <div>
                    <p style={{ fontWeight: 500, fontSize: '0.92rem' }}>{habit.name}</p>
                    <p className="meta-line">
                      <span>{habit.category}</span>
                      <span className="meta-sep">·</span>
                      <span>{habit.unitLabel}</span>
                    </p>
                  </div>
                </div>
                <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {habit.weekCount}/{habit.targetPerWeek} wk
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom 2-column: Roadmap Phase + Deadlines */}
      <div className="grid-2">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">
                Active Roadmap: {data.activePhase?.monthLabel ?? '2027 Plan'}
              </h2>
              <p className="panel-subtitle">{data.activePhase?.quarterLabel}</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('roadmap')}
            >
              Full Roadmap
              <ArrowRight size={14} />
            </button>
          </div>

          {data.activePhase ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ fontWeight: 600 }}>{data.activePhase.title}</p>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                {data.activePhase.focusSummary}
              </p>
              <div className="row-list">
                {data.activePhase.milestones.map((ms) => (
                  <div key={ms.id} className="row-item" style={{ padding: '10px 0' }}>
                    <span className={ms.completed ? 'task-title-done' : ''}>{ms.title}</span>
                    <span className="meta-line">{ms.completed ? 'Done' : ms.category}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="empty-state">No active roadmap phase found.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Upcoming Deadlines</h2>
              <p className="panel-subtitle">DocMind FYP milestones & saved opportunities</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('fyp')}
            >
              DocMind Workspace
              <ArrowRight size={14} />
            </button>
          </div>

          {data.upcomingDeadlines.length === 0 ? (
            <div className="empty-state">
              <p>No upcoming deadlines scheduled.</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigate('opportunities')}
              >
                Add Opportunity or Deadline
              </button>
            </div>
          ) : (
            <div className="row-list">
              {data.upcomingDeadlines.map((item) => (
                <div key={item.id} className="row-item">
                  <div>
                    <p style={{ fontWeight: 500 }}>{item.title}</p>
                    <p className="meta-line">
                      <span>{item.source}</span>
                      <span className="meta-sep">·</span>
                      <span>{item.status.replace('_', ' ')}</span>
                    </p>
                  </div>
                  <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--accent-text)' }}>
                    {formatShortDate(item.deadline)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

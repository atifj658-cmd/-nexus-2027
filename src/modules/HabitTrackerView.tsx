import React, { useCallback, useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatShortDate } from '../shared/karachiTime';
import { HabitItem, HabitLogItem } from '../types/nexus';

interface HabitsPayload {
  today: string;
  weekStartDate: string;
  weekEndDate: string;
  weekDays: string[];
  habits: HabitItem[];
  logs: HabitLogItem[];
}

export const HabitTrackerView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [data, setData] = useState<HabitsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHabits = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const payload = await apiRequest<HabitsPayload>(firebaseUser, '/api/habits');
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load habits.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadHabits();
  }, [loadHabits]);

  const toggleDay = async (habitId: number, logDate: string) => {
    if (!firebaseUser || !data) return;
    try {
      const res = await apiRequest<{ log: HabitLogItem }>(firebaseUser, '/api/habits/toggle', {
        method: 'POST',
        body: JSON.stringify({ habitId, logDate }),
      });

      setData((prev) => {
        if (!prev) return prev;
        const idx = prev.logs.findIndex(
          (l) => l.habitId === habitId && l.logDate === logDate
        );
        const nextLogs = [...prev.logs];
        if (idx >= 0) {
          nextLogs[idx] = res.log;
        } else {
          nextLogs.push(res.log);
        }
        return { ...prev, logs: nextLogs };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update habit check-in.');
    }
  };

  if (loading && !data) {
    return (
      <div className="content-container">
        <div className="panel">
          <div className="skeleton" style={{ height: 220 }} />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="content-container">
        <div className="banner banner-error">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadHabits}>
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
            <p>Unable to load Habit Tracker right now.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={loadHabits}>
              Reload Habits
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isDone = (habitId: number, dateStr: string) =>
    data.logs.some((l) => l.habitId === habitId && l.logDate === dateStr && l.completed);

  const totalWeeklyTarget = data.habits.reduce((s, h) => s + h.targetPerWeek, 0);
  const totalWeeklyCompleted = data.habits.reduce((s, h) => {
    const count = data.weekDays.filter((d) => isDone(h.id, d)).length;
    return s + Math.min(count, h.targetPerWeek);
  }, 0);
  const weeklyConsistencyPct =
    totalWeeklyTarget > 0 ? Math.round((totalWeeklyCompleted / totalWeeklyTarget) * 100) : 0;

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
            {formatShortDate(data.weekStartDate)} – {formatShortDate(data.weekEndDate)} · PKT
          </p>
          <h1 className="page-title">Habit Tracker</h1>
        </div>
      </div>

      <div className="grid-3">
        <div className="kpi-card">
          <span className="kpi-label">Weekly Rhythm</span>
          <span className="kpi-value">{weeklyConsistencyPct}%</span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${weeklyConsistencyPct}%` }} />
          </div>
          <span className="kpi-meta">Focused on returning gently each day</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Sessions Logged This Week</span>
          <span className="kpi-value">
            {data.habits.reduce(
              (s, h) => s + data.weekDays.filter((d) => isDone(h.id, d)).length,
              0
            )}
          </span>
          <span className="kpi-meta tabular">Target across 8 habits: {totalWeeklyTarget}</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Completed Today</span>
          <span className="kpi-value">
            {data.habits.filter((h) => isDone(h.id, data.today)).length}/{data.habits.length}
          </span>
          <span className="kpi-meta mono">{formatShortDate(data.today)}</span>
        </div>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Weekly Consistency Matrix</h2>
            <p className="panel-subtitle">
              Missed days simply remain open—tap any day to record progress without pressure
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Habit</th>
                {data.weekDays.map((day) => {
                  const isToday = day === data.today;
                  return (
                    <th key={day} style={{ textAlign: 'center' }}>
                      <div
                        className="mono"
                        style={{
                          color: isToday ? 'var(--accent-text)' : 'var(--text-muted)',
                        }}
                      >
                        {formatShortDate(day)}
                      </div>
                    </th>
                  );
                })}
                <th style={{ textAlign: 'right' }}>Weekly</th>
              </tr>
            </thead>
            <tbody>
              {data.habits.map((habit) => {
                const doneCount = data.weekDays.filter((d) => isDone(habit.id, d)).length;
                return (
                  <tr key={habit.id}>
                    <td>
                      <p style={{ fontWeight: 600 }}>{habit.name}</p>
                      <p className="meta-line">
                        <span>{habit.category}</span>
                        <span className="meta-sep">·</span>
                        <span>{habit.unitLabel}</span>
                      </p>
                    </td>
                    {data.weekDays.map((day) => {
                      const checked = isDone(habit.id, day);
                      return (
                        <td key={day} style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            className={`habit-cell-btn ${checked ? 'done' : ''}`}
                            onClick={() => toggleDay(habit.id, day)}
                            aria-label={`${habit.name} on ${day}: ${checked ? 'completed' : 'not logged'}`}
                          >
                            {checked && <Check size={15} />}
                          </button>
                        </td>
                      );
                    })}
                    <td style={{ textAlign: 'right' }}>
                      <span className="mono" style={{ fontWeight: 600 }}>
                        {doneCount}/{habit.targetPerWeek}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

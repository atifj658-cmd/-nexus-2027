import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '../shared/constants';
import {
  addDaysToDateStr,
  formatKarachiDisplayDate,
  formatShortDate,
  getKarachiDateString,
} from '../shared/karachiTime';
import { TaskItem } from '../types/nexus';

interface TaskFormState {
  id?: number;
  title: string;
  category: string;
  description: string;
  reason: string;
  expectedOutcome: string;
  estimatedMinutes: number;
  priority: 'high' | 'medium' | 'low';
  plannedDate: string;
}

export const DailyPlannerView: React.FC = () => {
  const { firebaseUser, profile, updateProfile } = useAuth();
  const todayStr = getKarachiDateString();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [carryoverList, setCarryoverList] = useState<TaskItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [form, setForm] = useState<TaskFormState>({
    title: '',
    category: 'Career & Programming',
    description: '',
    reason: '',
    expectedOutcome: '',
    estimatedMinutes: 45,
    priority: 'medium',
    plannedDate: todayStr,
  });

  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPlanner = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const [tasksRes, carryRes] = await Promise.all([
        apiRequest<{ tasks: TaskItem[] }>(firebaseUser, `/api/tasks?date=${selectedDate}`),
        apiRequest<{ candidates: TaskItem[] }>(firebaseUser, '/api/tasks/carryover-candidates'),
      ]);
      setTasks(tasksRes.tasks);
      setCarryoverList(carryRes.candidates);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load daily planner.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, selectedDate]);

  useEffect(() => {
    loadPlanner();
  }, [loadPlanner]);

  const capacity = profile?.dailyCapacityMinutes ?? 240;
  const activeTasks = tasks.filter((t) => t.status !== 'skipped');
  const scheduledMinutes = activeTasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);
  const overloaded = scheduledMinutes > capacity;

  const filteredTasks =
    categoryFilter === 'All'
      ? activeTasks
      : activeTasks.filter((t) => t.category === categoryFilter);

  const openCreateModal = () => {
    setForm({
      title: '',
      category: 'Career & Programming',
      description: '',
      reason: '',
      expectedOutcome: '',
      estimatedMinutes: 45,
      priority: 'medium',
      plannedDate: selectedDate,
    });
    setModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setForm({
      id: task.id,
      title: task.title,
      category: task.category,
      description: task.description,
      reason: task.reason,
      expectedOutcome: task.expectedOutcome,
      estimatedMinutes: task.estimatedMinutes,
      priority: task.priority,
      plannedDate: task.plannedDate,
    });
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !form.title.trim()) return;
    setSavingTask(true);
    setError(null);
    try {
      if (form.id) {
        await apiRequest(firebaseUser, `/api/tasks/${form.id}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        setNotice('Task updated.');
      } else {
        await apiRequest(firebaseUser, '/api/tasks', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setNotice('Task added to planner.');
      }
      setModalOpen(false);
      await loadPlanner();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save task.');
    } finally {
      setSavingTask(false);
    }
  };

  const toggleComplete = async (task: TaskItem) => {
    if (!firebaseUser) return;
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await apiRequest(firebaseUser, `/api/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadPlanner();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task status.');
    }
  };

  const confirmDelete = async () => {
    if (!firebaseUser || !deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(firebaseUser, `/api/tasks/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      setDeleteTarget(null);
      setNotice('Task removed.');
      await loadPlanner();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task.');
    } finally {
      setDeleting(false);
    }
  };

  const handleGeneratePlan = async () => {
    if (!firebaseUser) return;
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ created: TaskItem[]; skippedReason: string | null }>(
        firebaseUser,
        '/api/tasks/generate',
        {
          method: 'POST',
          body: JSON.stringify({ date: selectedDate }),
        }
      );
      if (res.skippedReason) {
        setNotice(res.skippedReason);
      } else {
        setNotice(`Generated ${res.created.length} balanced tasks from your active 2027 roadmap.`);
      }
      await loadPlanner();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate daily plan.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCarryover = async (
    taskId: number,
    action: 'carry' | 'dismiss',
    targetDate: string = todayStr
  ) => {
    if (!firebaseUser) return;
    try {
      await apiRequest(firebaseUser, '/api/tasks/carryover', {
        method: 'POST',
        body: JSON.stringify({ taskId, action, targetDate }),
      });
      setNotice(action === 'carry' ? `Moved task to ${targetDate}.` : 'Past task dismissed.');
      await loadPlanner();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update carryover task.');
    }
  };

  const handleCapacityChange = async (newCap: number) => {
    try {
      await updateProfile({ dailyCapacityMinutes: newCap });
      setNotice(`Daily focus budget updated to ${Math.round((newCap / 60) * 10) / 10}h.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update capacity.');
    }
  };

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

      {notice && (
        <div className="banner">
          <span>{notice}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNotice(null)}>
            Close
          </button>
        </div>
      )}

      <div className="page-header">
        <div>
          <p className="page-kicker mono">{formatKarachiDisplayDate(selectedDate)}</p>
          <h1 className="page-title">Daily Planner</h1>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleGeneratePlan}
            disabled={generating || overloaded}
          >
            <Sparkles size={16} />
            {generating ? 'Generating...' : 'Generate from Roadmap'}
          </button>
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} />
            Add Task
          </button>
        </div>
      </div>

      {/* Date Navigation & Capacity Budget */}
      <section className="panel">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="icon-btn"
              aria-label="Previous day"
              onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, -1))}
            >
              <ChevronLeft size={16} />
            </button>
            <input
              type="date"
              className="input mono"
              style={{ width: 165 }}
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            />
            <button
              type="button"
              className="icon-btn"
              aria-label="Next day"
              onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, 1))}
            >
              <ChevronRight size={16} />
            </button>
            {selectedDate !== todayStr && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedDate(todayStr)}
              >
                Today (PKT)
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Daily Load: </span>
              <strong
                className="mono"
                style={{ color: overloaded ? 'var(--status-warning)' : 'var(--text-primary)' }}
              >
                {scheduledMinutes}m / {capacity}m
              </strong>
            </div>
            <select
              className="select"
              style={{ width: 145 }}
              aria-label="Daily focus budget"
              value={capacity}
              onChange={(e) => handleCapacityChange(Number(e.target.value))}
            >
              <option value={180}>Budget: 3.0 hrs</option>
              <option value={240}>Budget: 4.0 hrs</option>
              <option value={300}>Budget: 5.0 hrs</option>
              <option value={360}>Budget: 6.0 hrs</option>
            </select>
          </div>
        </div>

        <div className="progress-track" style={{ marginTop: 14 }}>
          <div
            className="progress-fill"
            style={{
              width: `${Math.min(100, Math.round((scheduledMinutes / capacity) * 100))}%`,
              backgroundColor: overloaded ? 'var(--status-warning)' : 'var(--accent)',
            }}
          />
        </div>
        {overloaded && (
          <p style={{ fontSize: '0.82rem', color: 'var(--status-warning)', marginTop: 8 }}>
            Capacity warning: Today’s tasks exceed your {capacity}m focus budget. Consider
            rescheduling lower-priority items to keep the day realistic.
          </p>
        )}
      </section>

      {/* Carryover Approval Queue */}
      {carryoverList.length > 0 && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">
                Unfinished Past Tasks ({carryoverList.length})
              </h2>
              <p className="panel-subtitle">
                Carryover requires your approval—move forward, reschedule, or dismiss
              </p>
            </div>
          </div>

          <div className="row-list">
            {carryoverList.map((task) => (
              <div key={task.id} className="row-item" style={{ alignItems: 'center' }}>
                <div>
                  <p style={{ fontWeight: 500 }}>{task.title}</p>
                  <p className="meta-line">
                    <span>{task.category}</span>
                    <span className="meta-sep">·</span>
                    <span className="mono">From {formatShortDate(task.plannedDate)}</span>
                    <span className="meta-sep">·</span>
                    <span className="mono">{task.estimatedMinutes}m</span>
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleCarryover(task.id, 'carry', selectedDate)}
                  >
                    <RotateCcw size={13} />
                    Move to {selectedDate === todayStr ? 'Today' : formatShortDate(selectedDate)}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleCarryover(task.id, 'dismiss')}
                  >
                    Skip
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Category Filter */}
      <div className="segmented" role="tablist" aria-label="Filter tasks by category">
        {['All', ...TASK_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            className={`segmented-btn ${categoryFilter === cat ? 'active' : ''}`}
            onClick={() => setCategoryFilter(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Task List */}
      <section className="panel">
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="skeleton" style={{ height: 54 }} />
            <div className="skeleton" style={{ height: 54 }} />
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="empty-state">
            <Calendar size={24} />
            <p>
              {categoryFilter === 'All'
                ? 'No tasks scheduled for this date.'
                : `No tasks in ${categoryFilter} for this date.`}
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleGeneratePlan}>
                Generate Balanced Tasks
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
                Add Custom Task
              </button>
            </div>
          </div>
        ) : (
          <div className="row-list">
            {filteredTasks.map((task) => {
              const done = task.status === 'completed';
              return (
                <div key={task.id} className="row-item">
                  <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flex: 1 }}>
                    <button
                      type="button"
                      className={`check-btn ${done ? 'checked' : ''}`}
                      onClick={() => toggleComplete(task)}
                      aria-label={`Toggle completion for ${task.title}`}
                    >
                      {done && <Check size={14} />}
                    </button>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p
                        className={done ? 'task-title-done' : ''}
                        style={{ fontWeight: 600, fontSize: '0.96rem' }}
                      >
                        {task.title}
                      </p>
                      <div className="meta-line" style={{ marginTop: 4 }}>
                        <span>{task.category}</span>
                        <span className="meta-sep">·</span>
                        <span className="mono">{task.estimatedMinutes} min</span>
                        <span className="meta-sep">·</span>
                        <span className={`tone-${task.priority}`}>
                          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                        </span>
                        {task.originalDate !== task.plannedDate && (
                          <>
                            <span className="meta-sep">·</span>
                            <span>Carried from {formatShortDate(task.originalDate)}</span>
                          </>
                        )}
                      </div>

                      {task.description && (
                        <p
                          style={{
                            marginTop: 8,
                            color: 'var(--text-secondary)',
                            fontSize: '0.88rem',
                          }}
                        >
                          {task.description}
                        </p>
                      )}

                      {(task.reason || task.expectedOutcome) && (
                        <div
                          style={{
                            marginTop: 8,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            fontSize: '0.82rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {task.reason && (
                            <span>
                              <strong style={{ color: 'var(--text-secondary)' }}>Why:</strong>{' '}
                              {task.reason}
                            </span>
                          )}
                          {task.expectedOutcome && (
                            <span>
                              <strong style={{ color: 'var(--text-secondary)' }}>Outcome:</strong>{' '}
                              {task.expectedOutcome}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Edit ${task.title}`}
                      onClick={() => openEditModal(task)}
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete ${task.title}`}
                      onClick={() => setDeleteTarget(task)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create / Edit Task Modal */}
      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-panel" onSubmit={handleSaveTask}>
            <div className="modal-header">
              <h3>{form.id ? 'Edit Task' : 'New Daily Task'}</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="task-title">
                Title
              </label>
              <input
                id="task-title"
                className="input"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Refactor DocMind file upload state with reducer"
              />
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="task-category">
                  Category
                </label>
                <select
                  id="task-category"
                  className="select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {TASK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="task-date">
                  Planned Date (PKT)
                </label>
                <input
                  id="task-date"
                  type="date"
                  className="input mono"
                  value={form.plannedDate}
                  onChange={(e) => setForm({ ...form, plannedDate: e.target.value })}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="task-duration">
                  Estimated Duration (minutes)
                </label>
                <input
                  id="task-duration"
                  type="number"
                  min={5}
                  max={240}
                  step={5}
                  className="input mono"
                  value={form.estimatedMinutes}
                  onChange={(e) =>
                    setForm({ ...form, estimatedMinutes: Number(e.target.value) || 30 })
                  }
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="task-priority">
                  Priority
                </label>
                <select
                  id="task-priority"
                  className="select"
                  value={form.priority}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      priority: e.target.value as 'high' | 'medium' | 'low',
                    })
                  }
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="task-desc">
                Description
              </label>
              <textarea
                id="task-desc"
                className="textarea"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Concrete steps or scope..."
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="task-reason">
                Reason (Why this matters now)
              </label>
              <input
                id="task-reason"
                className="input"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Connects to 2027 roadmap or personal anchor..."
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="task-outcome">
                Expected Outcome
              </label>
              <input
                id="task-outcome"
                className="input"
                value={form.expectedOutcome}
                onChange={(e) => setForm({ ...form, expectedOutcome: e.target.value })}
                placeholder="What does finished look like?"
              />
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingTask}>
                {savingTask ? 'Saving...' : form.id ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Task"
        message={`Remove "${deleteTarget?.title}" from your planner? Completed history will remain untouched for other days.`}
        confirmLabel="Delete Task"
        danger
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

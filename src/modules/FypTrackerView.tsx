import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { FYP_PHASES } from '../shared/constants';
import { formatShortDate } from '../shared/karachiTime';
import { FypItem } from '../types/nexus';

export const FypTrackerView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [items, setItems] = useState<FypItem[]>([]);
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<{
    id?: number;
    phase: FypItem['phase'];
    itemType: FypItem['itemType'];
    title: string;
    details: string;
    deadline: string;
    status: FypItem['status'];
    progressPercent: number;
  }>({
    phase: 'frontend',
    itemType: 'task',
    title: '',
    details: '',
    deadline: '',
    status: 'todo',
    progressPercent: 0,
  });

  const [deleteTarget, setDeleteTarget] = useState<FypItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadFyp = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ items: FypItem[] }>(firebaseUser, '/api/fyp');
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load DocMind workspace.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadFyp();
  }, [loadFyp]);

  const openCreate = (defaultPhase: FypItem['phase'] = 'frontend') => {
    setForm({
      phase: defaultPhase,
      itemType: 'task',
      title: '',
      details: '',
      deadline: '',
      status: 'todo',
      progressPercent: 0,
    });
    setModalOpen(true);
  };

  const openEdit = (item: FypItem) => {
    setForm({
      id: item.id,
      phase: item.phase,
      itemType: item.itemType,
      title: item.title,
      details: item.details,
      deadline: item.deadline || '',
      status: item.status,
      progressPercent: item.progressPercent,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !form.title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        deadline: form.deadline || null,
      };
      if (form.id) {
        await apiRequest(firebaseUser, `/api/fyp/${form.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest(firebaseUser, '/api/fyp', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await loadFyp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save DocMind item.');
    } finally {
      setSaving(false);
    }
  };

  const quickStatusChange = async (item: FypItem, nextStatus: FypItem['status']) => {
    if (!firebaseUser) return;
    try {
      await apiRequest(firebaseUser, `/api/fyp/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          progressPercent: nextStatus === 'done' ? 100 : item.progressPercent,
        }),
      });
      await loadFyp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const confirmDelete = async () => {
    if (!firebaseUser || !deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(firebaseUser, `/api/fyp/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadFyp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item.');
    } finally {
      setDeleting(false);
    }
  };

  const visibleItems =
    phaseFilter === 'all' ? items : items.filter((item) => item.phase === phaseFilter);

  const blockers = items.filter((i) => i.itemType === 'blocker' || i.status === 'blocked');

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
          <p className="page-kicker">Final Year Project · AI Document Workspace</p>
          <h1 className="page-title">DocMind FYP Tracker</h1>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openCreate(phaseFilter === 'all' ? 'frontend' : (phaseFilter as FypItem['phase']))}
          >
            <Plus size={16} />
            Add FYP Item
          </button>
        </div>
      </div>

      {/* Phase Overview Strip */}
      <div className="grid-4">
        {FYP_PHASES.map((phase) => {
          const phaseItems = items.filter((i) => i.phase === phase.id);
          const avgProgress =
            phaseItems.length > 0
              ? Math.round(
                  phaseItems.reduce((sum, i) => sum + i.progressPercent, 0) / phaseItems.length
                )
              : 0;
          const doneCount = phaseItems.filter((i) => i.status === 'done').length;

          return (
            <div key={phase.id} className="kpi-card">
              <span className="kpi-label">{phase.label}</span>
              <span className="kpi-value">{avgProgress}%</span>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${avgProgress}%` }} />
              </div>
              <span className="kpi-meta tabular">
                {doneCount}/{phaseItems.length} completed
              </span>
            </div>
          );
        })}
      </div>

      {blockers.length > 0 && (
        <div className="banner banner-warning">
          <span>
            Active DocMind blockers ({blockers.length}):{' '}
            <strong>{blockers.map((b) => b.title).join(', ')}</strong>
          </span>
        </div>
      )}

      <div className="segmented" role="tablist" aria-label="Filter DocMind phase">
        <button
          type="button"
          className={`segmented-btn ${phaseFilter === 'all' ? 'active' : ''}`}
          onClick={() => setPhaseFilter('all')}
        >
          All Phases
        </button>
        {FYP_PHASES.map((phase) => (
          <button
            key={phase.id}
            type="button"
            className={`segmented-btn ${phaseFilter === phase.id ? 'active' : ''}`}
            onClick={() => setPhaseFilter(phase.id)}
          >
            {phase.label}
          </button>
        ))}
      </div>

      <section className="panel">
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="skeleton" style={{ height: 50 }} />
            <div className="skeleton" style={{ height: 50 }} />
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="empty-state">
            <p>No milestones, tasks, or notes logged for this phase yet.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openCreate()}>
              Create First Item
            </button>
          </div>
        ) : (
          <div className="row-list">
            {visibleItems.map((item) => {
              const phaseLabel = FYP_PHASES.find((p) => p.id === item.phase)?.label ?? item.phase;
              return (
                <div key={item.id} className="row-item">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p
                      className={item.status === 'done' ? 'task-title-done' : ''}
                      style={{ fontWeight: 600 }}
                    >
                      {item.title}
                    </p>
                    <div className="meta-line" style={{ marginTop: 4 }}>
                      <span>{phaseLabel}</span>
                      <span className="meta-sep">·</span>
                      <span>{item.itemType.charAt(0).toUpperCase() + item.itemType.slice(1)}</span>
                      <span className="meta-sep">·</span>
                      <span className="mono">{item.progressPercent}%</span>
                      {item.deadline && (
                        <>
                          <span className="meta-sep">·</span>
                          <span className="mono">Due {formatShortDate(item.deadline)}</span>
                        </>
                      )}
                    </div>
                    {item.details && (
                      <p style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                        {item.details}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <select
                      className="select"
                      style={{ width: 130, padding: '6px 8px', fontSize: '0.82rem' }}
                      value={item.status}
                      aria-label={`Status for ${item.title}`}
                      onChange={(e) =>
                        quickStatusChange(item, e.target.value as FypItem['status'])
                      }
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="blocked">Blocked</option>
                      <option value="done">Done</option>
                    </select>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Edit ${item.title}`}
                      onClick={() => openEdit(item)}
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete ${item.title}`}
                      onClick={() => setDeleteTarget(item)}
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

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-panel" onSubmit={handleSave}>
            <div className="modal-header">
              <h3>{form.id ? 'Edit DocMind Item' : 'New DocMind Item'}</h3>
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
              <label className="field-label" htmlFor="fyp-title">
                Title
              </label>
              <input
                id="fyp-title"
                className="input"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="fyp-phase">
                  Phase
                </label>
                <select
                  id="fyp-phase"
                  className="select"
                  value={form.phase}
                  onChange={(e) =>
                    setForm({ ...form, phase: e.target.value as FypItem['phase'] })
                  }
                >
                  {FYP_PHASES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="fyp-type">
                  Item Type
                </label>
                <select
                  id="fyp-type"
                  className="select"
                  value={form.itemType}
                  onChange={(e) =>
                    setForm({ ...form, itemType: e.target.value as FypItem['itemType'] })
                  }
                >
                  <option value="milestone">Milestone</option>
                  <option value="task">Task</option>
                  <option value="blocker">Blocker</option>
                  <option value="note">Technical Note</option>
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="fyp-status">
                  Status
                </label>
                <select
                  id="fyp-status"
                  className="select"
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as FypItem['status'] })
                  }
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="blocked">Blocked</option>
                  <option value="done">Done</option>
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="fyp-deadline">
                  Deadline
                </label>
                <input
                  id="fyp-deadline"
                  type="date"
                  className="input mono"
                  value={form.deadline}
                  onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="fyp-progress">
                Progress ({form.progressPercent}%)
              </label>
              <input
                id="fyp-progress"
                type="range"
                min={0}
                max={100}
                step={5}
                value={form.progressPercent}
                onChange={(e) => setForm({ ...form, progressPercent: Number(e.target.value) })}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="fyp-details">
                Details / Architecture Notes
              </label>
              <textarea
                id="fyp-details"
                className="textarea"
                value={form.details}
                onChange={(e) => setForm({ ...form, details: e.target.value })}
              />
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove FYP Item"
        message={`Delete "${deleteTarget?.title}" from DocMind tracker?`}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

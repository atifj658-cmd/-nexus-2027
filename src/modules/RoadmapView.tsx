import React, { useCallback, useEffect, useState } from 'react';
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { TASK_CATEGORIES } from '../shared/constants';
import { RoadmapMilestone, RoadmapPhase } from '../types/nexus';

export const RoadmapView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [phases, setPhases] = useState<RoadmapPhase[]>([]);
  const [quarterFilter, setQuarterFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingPhase, setEditingPhase] = useState<RoadmapPhase | null>(null);
  const [objectivesText, setObjectivesText] = useState('');
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneCat, setNewMilestoneCat] = useState<string>('Career & Programming');
  const [saving, setSaving] = useState(false);

  const loadRoadmap = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ phases: RoadmapPhase[] }>(firebaseUser, '/api/roadmap');
      setPhases(res.phases);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load roadmap.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadRoadmap();
  }, [loadRoadmap]);

  const quarters = ['All', ...Array.from(new Set(phases.map((p) => p.quarterLabel)))];
  const visiblePhases =
    quarterFilter === 'All'
      ? phases
      : phases.filter((p) => p.quarterLabel === quarterFilter);

  const toggleMilestone = async (phase: RoadmapPhase, milestoneId: string) => {
    if (!firebaseUser) return;
    const updatedMilestones = phase.milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    try {
      const res = await apiRequest<{ phase: RoadmapPhase }>(
        firebaseUser,
        `/api/roadmap/${phase.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ milestones: updatedMilestones }),
        }
      );
      setPhases((prev) => prev.map((p) => (p.id === phase.id ? res.phase : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update milestone.');
    }
  };

  const openEdit = (phase: RoadmapPhase) => {
    setEditingPhase({
      ...phase,
      milestones: [...phase.milestones],
      quarterlyObjectives: [...phase.quarterlyObjectives],
    });
    setObjectivesText(phase.quarterlyObjectives.join('\n'));
    setNewMilestoneTitle('');
  };

  const addDraftMilestone = () => {
    if (!editingPhase || !newMilestoneTitle.trim()) return;
    const next: RoadmapMilestone = {
      id: `ms-${Date.now()}`,
      title: newMilestoneTitle.trim(),
      completed: false,
      category: newMilestoneCat,
    };
    setEditingPhase({
      ...editingPhase,
      milestones: [...editingPhase.milestones, next],
    });
    setNewMilestoneTitle('');
  };

  const removeDraftMilestone = (id: string) => {
    if (!editingPhase) return;
    setEditingPhase({
      ...editingPhase,
      milestones: editingPhase.milestones.filter((m) => m.id !== id),
    });
  };

  const savePhaseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !editingPhase) return;
    setSaving(true);
    setError(null);
    try {
      const parsedObjectives = objectivesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const res = await apiRequest<{ phase: RoadmapPhase }>(
        firebaseUser,
        `/api/roadmap/${editingPhase.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            title: editingPhase.title,
            focusSummary: editingPhase.focusSummary,
            status: editingPhase.status,
            quarterlyObjectives: parsedObjectives,
            milestones: editingPhase.milestones,
          }),
        }
      );
      setPhases((prev) => prev.map((p) => (p.id === editingPhase.id ? res.phase : p)));
      setEditingPhase(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save roadmap changes.');
    } finally {
      setSaving(false);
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

      <div className="page-header">
        <div>
          <p className="page-kicker">December 2026 — December 2027</p>
          <h1 className="page-title">2027 Career & Growth Roadmap</h1>
        </div>
      </div>

      <div className="segmented" role="tablist" aria-label="Filter roadmap by quarter">
        {quarters.map((q) => (
          <button
            key={q}
            type="button"
            className={`segmented-btn ${quarterFilter === q ? 'active' : ''}`}
            onClick={() => setQuarterFilter(q)}
          >
            {q}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="panel">
              <div className="skeleton" style={{ height: 22, width: '50%', marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 64 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid-2">
          {visiblePhases.map((phase) => {
            const doneCount = phase.milestones.filter((m) => m.completed).length;
            const totalCount = phase.milestones.length;
            const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

            return (
              <section key={phase.id} className="panel">
                <div className="panel-header">
                  <div>
                    <div className="meta-line" style={{ marginBottom: 4 }}>
                      <span className="mono">{phase.monthLabel}</span>
                      <span className="meta-sep">·</span>
                      <span>{phase.quarterLabel}</span>
                      <span className="meta-sep">·</span>
                      <span
                        style={{
                          color:
                            phase.status === 'active'
                              ? 'var(--accent-text)'
                              : phase.status === 'completed'
                                ? 'var(--status-success)'
                                : 'var(--text-muted)',
                          fontWeight: 600,
                        }}
                      >
                        {phase.status.charAt(0).toUpperCase() + phase.status.slice(1)}
                      </span>
                    </div>
                    <h2 className="panel-title">{phase.title}</h2>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Edit ${phase.monthLabel}`}
                    onClick={() => openEdit(phase)}
                  >
                    <Edit3 size={15} />
                  </button>
                </div>

                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: 14 }}>
                  {phase.focusSummary}
                </p>

                <div style={{ marginBottom: 14 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.78rem',
                      color: 'var(--text-muted)',
                      marginBottom: 6,
                    }}
                  >
                    <span>Milestones</span>
                    <span className="mono">
                      {doneCount}/{totalCount} ({pct}%)
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {phase.quarterlyObjectives.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <p
                      style={{
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                        marginBottom: 6,
                      }}
                    >
                      Objectives
                    </p>
                    <ul
                      style={{
                        margin: 0,
                        paddingLeft: 18,
                        color: 'var(--text-secondary)',
                        fontSize: '0.86rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      {phase.quarterlyObjectives.map((obj, idx) => (
                        <li key={idx}>{obj}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="row-list">
                  {phase.milestones.map((ms) => (
                    <div key={ms.id} className="row-item" style={{ padding: '9px 0' }}>
                      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                        <button
                          type="button"
                          className={`check-btn ${ms.completed ? 'checked' : ''}`}
                          onClick={() => toggleMilestone(phase, ms.id)}
                          aria-label={`Toggle milestone ${ms.title}`}
                        >
                          {ms.completed && <Check size={13} />}
                        </button>
                        <div>
                          <p
                            className={ms.completed ? 'task-title-done' : ''}
                            style={{ fontSize: '0.88rem', fontWeight: 500 }}
                          >
                            {ms.title}
                          </p>
                          <p className="meta-line">{ms.category}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Edit Roadmap Phase Modal */}
      {editingPhase && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-panel" onSubmit={savePhaseEdit}>
            <div className="modal-header">
              <h3>Edit {editingPhase.monthLabel}</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setEditingPhase(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="rm-title">
                  Phase Title
                </label>
                <input
                  id="rm-title"
                  className="input"
                  required
                  value={editingPhase.title}
                  onChange={(e) => setEditingPhase({ ...editingPhase, title: e.target.value })}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="rm-status">
                  Phase Status
                </label>
                <select
                  id="rm-status"
                  className="select"
                  value={editingPhase.status}
                  onChange={(e) =>
                    setEditingPhase({
                      ...editingPhase,
                      status: e.target.value as RoadmapPhase['status'],
                    })
                  }
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="rm-summary">
                Focus Summary
              </label>
              <textarea
                id="rm-summary"
                className="textarea"
                value={editingPhase.focusSummary}
                onChange={(e) =>
                  setEditingPhase({ ...editingPhase, focusSummary: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="rm-objectives">
                Objectives (one per line)
              </label>
              <textarea
                id="rm-objectives"
                className="textarea"
                value={objectivesText}
                onChange={(e) => setObjectivesText(e.target.value)}
              />
            </div>

            <div className="field">
              <span className="field-label">Milestones</span>
              <div className="row-list">
                {editingPhase.milestones.map((ms) => (
                  <div key={ms.id} className="row-item" style={{ padding: '7px 0' }}>
                    <span style={{ fontSize: '0.86rem' }}>{ms.title}</span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove ${ms.title}`}
                      onClick={() => removeDraftMilestone(ms.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <input
                  className="input"
                  style={{ flex: '1 1 200px' }}
                  placeholder="Add milestone..."
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                />
                <select
                  className="select"
                  style={{ width: 170 }}
                  value={newMilestoneCat}
                  onChange={(e) => setNewMilestoneCat(e.target.value)}
                >
                  {TASK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn btn-secondary" onClick={addDraftMilestone}>
                  <Plus size={15} />
                  Add
                </button>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditingPhase(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Phase'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

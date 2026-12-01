import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { isSafeHttpUrl, LEARNING_STATUSES } from '../shared/constants';
import { LearningTopic } from '../types/nexus';

export const LearningTrackerView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [topics, setTopics] = useState<LearningTopic[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTopic, setSelectedTopic] = useState<LearningTopic | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [progressDraft, setProgressDraft] = useState(0);
  const [statusDraft, setStatusDraft] = useState<LearningTopic['status']>('Not Started');
  const [resourcesDraft, setResourcesDraft] = useState<Array<{ title: string; url: string }>>([]);
  const [newResTitle, setNewResTitle] = useState('');
  const [newResUrl, setNewResUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicTrack, setNewTopicTrack] = useState('AI Engineering');

  const loadTopics = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ topics: LearningTopic[] }>(firebaseUser, '/api/learning');
      setTopics(res.topics);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load learning topics.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  const openDetail = (topic: LearningTopic) => {
    setSelectedTopic(topic);
    setNotesDraft(topic.notes);
    setProgressDraft(topic.progressPercent);
    setStatusDraft(topic.status);
    setResourcesDraft([...topic.resources]);
    setNewResTitle('');
    setNewResUrl('');
  };

  const quickStatusChange = async (topic: LearningTopic, status: LearningTopic['status']) => {
    if (!firebaseUser) return;
    try {
      const res = await apiRequest<{ topic: LearningTopic }>(
        firebaseUser,
        `/api/learning/${topic.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }
      );
      setTopics((prev) => prev.map((t) => (t.id === topic.id ? res.topic : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const addResourceToDraft = () => {
    if (!newResTitle.trim() || !newResUrl.trim()) return;
    if (!isSafeHttpUrl(newResUrl)) {
      setError('Resource URL must start with http:// or https://.');
      return;
    }
    setResourcesDraft([
      ...resourcesDraft,
      { title: newResTitle.trim(), url: newResUrl.trim() },
    ]);
    setNewResTitle('');
    setNewResUrl('');
  };

  const saveTopicDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !selectedTopic) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ topic: LearningTopic }>(
        firebaseUser,
        `/api/learning/${selectedTopic.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: statusDraft,
            progressPercent: progressDraft,
            notes: notesDraft,
            resources: resourcesDraft,
          }),
        }
      );
      setTopics((prev) => prev.map((t) => (t.id === selectedTopic.id ? res.topic : t)));
      setSelectedTopic(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save learning topic.');
    } finally {
      setSaving(false);
    }
  };

  const createTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !newTopicName.trim()) return;
    setSaving(true);
    try {
      await apiRequest(firebaseUser, '/api/learning', {
        method: 'POST',
        body: JSON.stringify({ name: newTopicName.trim(), track: newTopicTrack }),
      });
      setNewTopicName('');
      setAddModalOpen(false);
      await loadTopics();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add topic.');
    } finally {
      setSaving(false);
    }
  };

  const visible =
    statusFilter === 'All' ? topics : topics.filter((t) => t.status === statusFilter);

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
          <p className="page-kicker">Full-Stack & AI Engineering Curriculum</p>
          <h1 className="page-title">Learning Tracker</h1>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setAddModalOpen(true)}>
            <Plus size={16} />
            Add Skill
          </button>
        </div>
      </div>

      <div className="segmented" role="tablist" aria-label="Filter learning topics">
        {['All', ...LEARNING_STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            className={`segmented-btn ${statusFilter === st ? 'active' : ''}`}
            onClick={() => setStatusFilter(st)}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="panel">
              <div className="skeleton" style={{ height: 90 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid-3">
          {visible.map((topic) => (
            <section key={topic.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="panel-header" style={{ marginBottom: 0 }}>
                <div>
                  <p className="meta-line">{topic.track}</p>
                  <h2 className="panel-title" style={{ marginTop: 2 }}>
                    {topic.name}
                  </h2>
                </div>
                <span className="mono" style={{ fontSize: '0.84rem', color: 'var(--accent-text)' }}>
                  {topic.progressPercent}%
                </span>
              </div>

              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${topic.progressPercent}%` }} />
              </div>

              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', flex: 1 }}>
                {topic.notes || 'No study notes added yet.'}
              </p>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <select
                  className="select"
                  style={{ width: 140, padding: '6px 8px', fontSize: '0.82rem' }}
                  value={topic.status}
                  aria-label={`Status for ${topic.name}`}
                  onChange={(e) =>
                    quickStatusChange(topic, e.target.value as LearningTopic['status'])
                  }
                >
                  {LEARNING_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openDetail(topic)}
                >
                  Notes & Links ({topic.resources.length})
                </button>
              </div>
            </section>
          ))}
        </div>
      )}

      {selectedTopic && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-panel" onSubmit={saveTopicDetail}>
            <div className="modal-header">
              <h3>{selectedTopic.name} — Notes & Resources</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setSelectedTopic(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="lr-status">
                  Status
                </label>
                <select
                  id="lr-status"
                  className="select"
                  value={statusDraft}
                  onChange={(e) =>
                    setStatusDraft(e.target.value as LearningTopic['status'])
                  }
                >
                  {LEARNING_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="lr-progress">
                  Progress ({progressDraft}%)
                </label>
                <input
                  id="lr-progress"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={progressDraft}
                  onChange={(e) => setProgressDraft(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="lr-notes">
                Study Notes
              </label>
              <textarea
                id="lr-notes"
                className="textarea"
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
              />
            </div>

            <div className="field">
              <span className="field-label">Saved Resources</span>
              <div className="row-list">
                {resourcesDraft.map((res, idx) => (
                  <div key={idx} className="row-item" style={{ padding: '7px 0', alignItems: 'center' }}>
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        color: 'var(--accent-text)',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.88rem',
                      }}
                    >
                      {res.title}
                      <ExternalLink size={13} />
                    </a>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove ${res.title}`}
                      onClick={() =>
                        setResourcesDraft(resourcesDraft.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <input
                  className="input"
                  style={{ flex: '1 1 150px' }}
                  placeholder="Resource title"
                  value={newResTitle}
                  onChange={(e) => setNewResTitle(e.target.value)}
                />
                <input
                  className="input"
                  style={{ flex: '1 1 200px' }}
                  placeholder="https://..."
                  value={newResUrl}
                  onChange={(e) => setNewResUrl(e.target.value)}
                />
                <button type="button" className="btn btn-secondary" onClick={addResourceToDraft}>
                  Add
                </button>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedTopic(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {addModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-panel" onSubmit={createTopic} style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3>Add Learning Skill</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setAddModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="new-skill-name">
                Skill / Technology
              </label>
              <input
                id="new-skill-name"
                className="input"
                required
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
                placeholder="e.g., Redis, LangGraph, System Design"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="new-skill-track">
                Track
              </label>
              <select
                id="new-skill-track"
                className="select"
                value={newTopicTrack}
                onChange={(e) => setNewTopicTrack(e.target.value)}
              >
                <option value="Frontend">Frontend</option>
                <option value="Backend">Backend</option>
                <option value="Data & Infra">Data & Infra</option>
                <option value="AI Engineering">AI Engineering</option>
                <option value="CS Foundations">CS Foundations</option>
              </select>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAddModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Adding...' : 'Add Skill'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

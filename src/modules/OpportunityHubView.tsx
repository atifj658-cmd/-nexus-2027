import React, { useCallback, useEffect, useState } from 'react';
import { Briefcase, ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { isSafeHttpUrl, OPPORTUNITY_KINDS, OPPORTUNITY_STATUSES } from '../shared/constants';
import { formatShortDate } from '../shared/karachiTime';
import { OpportunityItem } from '../types/nexus';

export const OpportunityHubView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [items, setItems] = useState<OpportunityItem[]>([]);
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    kind: 'internship' as OpportunityItem['kind'],
    title: '',
    organization: '',
    link: '',
    deadline: '',
    status: 'saved' as OpportunityItem['status'],
    notes: '',
  });
  const [deleteTarget, setDeleteTarget] = useState<OpportunityItem | null>(null);

  const loadOpportunities = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ opportunities: OpportunityItem[] }>(
        firebaseUser,
        '/api/opportunities'
      );
      setItems(res.opportunities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Opportunity Hub.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadOpportunities();
  }, [loadOpportunities]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !form.title.trim()) return;
    if (!isSafeHttpUrl(form.link)) {
      setError('Links must start with http:// or https://.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest(firebaseUser, '/api/opportunities', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          deadline: form.deadline || null,
        }),
      });
      setModalOpen(false);
      setForm({
        kind: 'internship',
        title: '',
        organization: '',
        link: '',
        deadline: '',
        status: 'saved',
        notes: '',
      });
      await loadOpportunities();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save opportunity.');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (item: OpportunityItem, status: OpportunityItem['status']) => {
    if (!firebaseUser) return;
    try {
      const res = await apiRequest<{ opportunity: OpportunityItem }>(
        firebaseUser,
        `/api/opportunities/${item.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }
      );
      setItems((prev) => prev.map((o) => (o.id === item.id ? res.opportunity : o)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const confirmDelete = async () => {
    if (!firebaseUser || !deleteTarget) return;
    setSaving(true);
    try {
      await apiRequest(firebaseUser, `/api/opportunities/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      setDeleteTarget(null);
      await loadOpportunities();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete item.');
    } finally {
      setSaving(false);
    }
  };

  const visible = kindFilter === 'all' ? items : items.filter((i) => i.kind === kindFilter);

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
          <p className="page-kicker">Internships, Roles, Hackathons, Freelance & Ideas</p>
          <h1 className="page-title">Opportunity Hub</h1>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} />
            Save Opportunity
          </button>
        </div>
      </div>

      <div className="segmented" role="tablist">
        <button
          type="button"
          className={`segmented-btn ${kindFilter === 'all' ? 'active' : ''}`}
          onClick={() => setKindFilter('all')}
        >
          All ({items.length})
        </button>
        {OPPORTUNITY_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            className={`segmented-btn ${kindFilter === k.id ? 'active' : ''}`}
            onClick={() => setKindFilter(k.id)}
          >
            {k.label}
          </button>
        ))}
      </div>

      <section className="panel">
        {loading ? (
          <div className="skeleton" style={{ height: 110 }} />
        ) : visible.length === 0 ? (
          <div className="empty-state">
            <Briefcase size={26} />
            <p>
              Save internships, software engineering roles, hackathons, interesting technologies, or
              product ideas here.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
              Add First Opportunity
            </button>
          </div>
        ) : (
          <div className="row-list">
            {visible.map((opp) => {
              const kindLabel =
                OPPORTUNITY_KINDS.find((k) => k.id === opp.kind)?.label ?? opp.kind;
              return (
                <div key={opp.id} className="row-item">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <p style={{ fontWeight: 600 }}>{opp.title}</p>
                      {opp.link && isSafeHttpUrl(opp.link) && (
                        <a
                          href={opp.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            color: 'var(--accent-text)',
                            fontSize: '0.82rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            textDecoration: 'none',
                          }}
                        >
                          Open Link
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                    <div className="meta-line" style={{ marginTop: 4 }}>
                      <span>{kindLabel}</span>
                      {opp.organization && (
                        <>
                          <span className="meta-sep">·</span>
                          <span>{opp.organization}</span>
                        </>
                      )}
                      {opp.deadline && (
                        <>
                          <span className="meta-sep">·</span>
                          <span className="mono">Deadline {formatShortDate(opp.deadline)}</span>
                        </>
                      )}
                    </div>
                    {opp.notes && (
                      <p style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                        {opp.notes}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <select
                      className="select"
                      style={{ width: 130, padding: '6px 8px', fontSize: '0.82rem' }}
                      value={opp.status}
                      aria-label={`Status for ${opp.title}`}
                      onChange={(e) =>
                        updateStatus(opp, e.target.value as OpportunityItem['status'])
                      }
                    >
                      {OPPORTUNITY_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.charAt(0).toUpperCase() + st.slice(1)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete ${opp.title}`}
                      onClick={() => setDeleteTarget(opp)}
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
          <form className="modal-panel" onSubmit={handleCreate}>
            <div className="modal-header">
              <h3>Save Opportunity or Idea</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="opp-kind">
                  Category
                </label>
                <select
                  id="opp-kind"
                  className="select"
                  value={form.kind}
                  onChange={(e) =>
                    setForm({ ...form, kind: e.target.value as OpportunityItem['kind'] })
                  }
                >
                  {OPPORTUNITY_KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="opp-status">
                  Status
                </label>
                <select
                  id="opp-status"
                  className="select"
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as OpportunityItem['status'] })
                  }
                >
                  {OPPORTUNITY_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="opp-title">
                Title
              </label>
              <input
                id="opp-title"
                className="input"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Full-Stack AI Summer Internship"
              />
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="opp-org">
                  Organization / Source
                </label>
                <input
                  id="opp-org"
                  className="input"
                  value={form.organization}
                  onChange={(e) => setForm({ ...form, organization: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="opp-deadline">
                  Deadline
                </label>
                <input
                  id="opp-deadline"
                  type="date"
                  className="input mono"
                  value={form.deadline}
                  onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="opp-link">
                Link (https://...)
              </label>
              <input
                id="opp-link"
                type="url"
                className="input"
                value={form.link}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="opp-notes">
                Notes & Next Step
              </label>
              <textarea
                id="opp-notes"
                className="textarea"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Opportunity"
        message={`Delete "${deleteTarget?.title}" from Opportunity Hub?`}
        confirmLabel="Delete"
        danger
        busy={saving}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

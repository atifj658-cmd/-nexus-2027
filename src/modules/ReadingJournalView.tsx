import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, FileText, Plus, Trash2, X } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatShortDate, getKarachiDateString } from '../shared/karachiTime';
import { BookItem, JournalEntry } from '../types/nexus';

export const ReadingJournalView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [books, setBooks] = useState<BookItem[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [activeSubtab, setActiveSubtab] = useState<'reading' | 'journal'>('reading');
  const [entryFilter, setEntryFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [bookModal, setBookModal] = useState(false);
  const [bookForm, setBookForm] = useState({
    title: '',
    author: '',
    category: 'Technical',
    totalPages: 250,
    currentPage: 0,
    keyTakeaways: '',
  });

  const [entryModal, setEntryModal] = useState(false);
  const [entryForm, setEntryForm] = useState({
    entryDate: getKarachiDateString(),
    entryType: 'reflection' as JournalEntry['entryType'],
    title: '',
    content: '',
    tagsRaw: '',
  });

  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'book' | 'entry';
    id: number;
    title: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const [booksRes, entriesRes] = await Promise.all([
        apiRequest<{ books: BookItem[] }>(firebaseUser, '/api/books'),
        apiRequest<{ entries: JournalEntry[] }>(firebaseUser, '/api/journal'),
      ]);
      setBooks(booksRes.books);
      setEntries(entriesRes.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Reading & Journal.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !bookForm.title.trim()) return;
    setSaving(true);
    try {
      await apiRequest(firebaseUser, '/api/books', {
        method: 'POST',
        body: JSON.stringify(bookForm),
      });
      setBookModal(false);
      setBookForm({
        title: '',
        author: '',
        category: 'Technical',
        totalPages: 250,
        currentPage: 0,
        keyTakeaways: '',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add book.');
    } finally {
      setSaving(false);
    }
  };

  const updateBookPages = async (book: BookItem, delta: number) => {
    if (!firebaseUser) return;
    const nextPage = Math.min(book.totalPages, Math.max(0, book.currentPage + delta));
    try {
      const res = await apiRequest<{ book: BookItem }>(firebaseUser, `/api/books/${book.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ currentPage: nextPage }),
      });
      setBooks((prev) => prev.map((b) => (b.id === book.id ? res.book : b)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update reading progress.');
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !entryForm.title.trim() || !entryForm.content.trim()) return;
    setSaving(true);
    try {
      const tags = entryForm.tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await apiRequest(firebaseUser, '/api/journal', {
        method: 'POST',
        body: JSON.stringify({
          entryDate: entryForm.entryDate,
          entryType: entryForm.entryType,
          title: entryForm.title,
          content: entryForm.content,
          tags,
        }),
      });
      setEntryModal(false);
      setEntryForm({
        entryDate: getKarachiDateString(),
        entryType: 'reflection',
        title: '',
        content: '',
        tagsRaw: '',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save journal entry.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!firebaseUser || !deleteTarget) return;
    setSaving(true);
    try {
      const url =
        deleteTarget.type === 'book'
          ? `/api/books/${deleteTarget.id}`
          : `/api/journal/${deleteTarget.id}`;
      await apiRequest(firebaseUser, url, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item.');
    } finally {
      setSaving(false);
    }
  };

  const filteredEntries =
    entryFilter === 'all' ? entries : entries.filter((e) => e.entryType === entryFilter);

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
          <p className="page-kicker">Books, Daily Reflections & Technical Notes</p>
          <h1 className="page-title">Reading & Journal</h1>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setBookModal(true)}>
            <Plus size={16} />
            Add Book
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setEntryModal(true)}>
            <Plus size={16} />
            Write Note
          </button>
        </div>
      </div>

      <div className="segmented" role="tablist">
        <button
          type="button"
          className={`segmented-btn ${activeSubtab === 'reading' ? 'active' : ''}`}
          onClick={() => setActiveSubtab('reading')}
        >
          Bookshelf ({books.length})
        </button>
        <button
          type="button"
          className={`segmented-btn ${activeSubtab === 'journal' ? 'active' : ''}`}
          onClick={() => setActiveSubtab('journal')}
        >
          Journal & Tech Notes ({entries.length})
        </button>
      </div>

      {loading ? (
        <div className="panel">
          <div className="skeleton" style={{ height: 120 }} />
        </div>
      ) : activeSubtab === 'reading' ? (
        books.length === 0 ? (
          <section className="panel">
            <div className="empty-state">
              <BookOpen size={26} />
              <p>Your reading list is empty. Add your current technical, Islamic, or growth book.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setBookModal(true)}>
                Add First Book
              </button>
            </div>
          </section>
        ) : (
          <div className="grid-2">
            {books.map((book) => {
              const pct =
                book.totalPages > 0 ? Math.round((book.currentPage / book.totalPages) * 100) : 0;
              return (
                <section key={book.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="panel-header" style={{ marginBottom: 0 }}>
                    <div>
                      <p className="meta-line">
                        <span>{book.category}</span>
                        <span className="meta-sep">·</span>
                        <span>{book.status.replace(/_/g, ' ')}</span>
                      </p>
                      <h2 className="panel-title" style={{ marginTop: 2 }}>
                        {book.title}
                      </h2>
                      {book.author && (
                        <p className="panel-subtitle">by {book.author}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove ${book.title}`}
                      onClick={() =>
                        setDeleteTarget({ type: 'book', id: book.id, title: book.title })
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.8rem',
                        color: 'var(--text-muted)',
                        marginBottom: 6,
                      }}
                    >
                      <span className="mono">
                        {book.currentPage} / {book.totalPages} pages
                      </span>
                      <span className="mono">{pct}%</span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  {book.keyTakeaways && (
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                      {book.keyTakeaways}
                    </p>
                  )}

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => updateBookPages(book, 10)}
                    >
                      +10 pages
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => updateBookPages(book, 25)}
                    >
                      +25 pages
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        )
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="segmented">
            {[
              { id: 'all', label: 'All Entries' },
              { id: 'reflection', label: 'Daily Reflections' },
              { id: 'technical_note', label: 'Technical Notes' },
              { id: 'weekly_note', label: 'Weekly Notes' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`segmented-btn ${entryFilter === f.id ? 'active' : ''}`}
                onClick={() => setEntryFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <section className="panel">
            {filteredEntries.length === 0 ? (
              <div className="empty-state">
                <FileText size={26} />
                <p>No journal or technical notes recorded yet.</p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setEntryModal(true)}
                >
                  Write First Entry
                </button>
              </div>
            ) : (
              <div className="row-list">
                {filteredEntries.map((entry) => (
                  <div key={entry.id} className="row-item">
                    <div style={{ flex: 1 }}>
                      <p style={{ fontWeight: 600 }}>{entry.title}</p>
                      <div className="meta-line" style={{ marginTop: 3 }}>
                        <span className="mono">{formatShortDate(entry.entryDate)}</span>
                        <span className="meta-sep">·</span>
                        <span>{entry.entryType.replace('_', ' ')}</span>
                        {entry.tags.length > 0 && (
                          <>
                            <span className="meta-sep">·</span>
                            <span>{entry.tags.join(', ')}</span>
                          </>
                        )}
                      </div>
                      <p
                        style={{
                          marginTop: 8,
                          color: 'var(--text-secondary)',
                          fontSize: '0.9rem',
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {entry.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete ${entry.title}`}
                      onClick={() =>
                        setDeleteTarget({ type: 'entry', id: entry.id, title: entry.title })
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {bookModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-panel" onSubmit={handleAddBook}>
            <div className="modal-header">
              <h3>Add Book</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setBookModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="bk-title">
                Book Title
              </label>
              <input
                id="bk-title"
                className="input"
                required
                value={bookForm.title}
                onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
              />
            </div>
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="bk-author">
                  Author
                </label>
                <input
                  id="bk-author"
                  className="input"
                  value={bookForm.author}
                  onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="bk-cat">
                  Category
                </label>
                <input
                  id="bk-cat"
                  className="input"
                  value={bookForm.category}
                  onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="bk-pages">
                  Total Pages
                </label>
                <input
                  id="bk-pages"
                  type="number"
                  min={1}
                  className="input mono"
                  value={bookForm.totalPages}
                  onChange={(e) => setBookForm({ ...bookForm, totalPages: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="bk-cur">
                  Current Page
                </label>
                <input
                  id="bk-cur"
                  type="number"
                  min={0}
                  className="input mono"
                  value={bookForm.currentPage}
                  onChange={(e) => setBookForm({ ...bookForm, currentPage: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="bk-notes">
                Key Takeaways
              </label>
              <textarea
                id="bk-notes"
                className="textarea"
                value={bookForm.keyTakeaways}
                onChange={(e) => setBookForm({ ...bookForm, keyTakeaways: e.target.value })}
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setBookModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Add Book'}
              </button>
            </div>
          </form>
        </div>
      )}

      {entryModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-panel" onSubmit={handleAddEntry}>
            <div className="modal-header">
              <h3>New Journal / Technical Note</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setEntryModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="jn-type">
                  Entry Type
                </label>
                <select
                  id="jn-type"
                  className="select"
                  value={entryForm.entryType}
                  onChange={(e) =>
                    setEntryForm({
                      ...entryForm,
                      entryType: e.target.value as JournalEntry['entryType'],
                    })
                  }
                >
                  <option value="reflection">Daily Reflection</option>
                  <option value="technical_note">Technical Learning Note</option>
                  <option value="weekly_note">Weekly Review Note</option>
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="jn-date">
                  Date (PKT)
                </label>
                <input
                  id="jn-date"
                  type="date"
                  className="input mono"
                  value={entryForm.entryDate}
                  onChange={(e) => setEntryForm({ ...entryForm, entryDate: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="jn-title">
                Title
              </label>
              <input
                id="jn-title"
                className="input"
                required
                value={entryForm.title}
                onChange={(e) => setEntryForm({ ...entryForm, title: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="jn-content">
                Content
              </label>
              <textarea
                id="jn-content"
                className="textarea"
                style={{ minHeight: 140 }}
                required
                value={entryForm.content}
                onChange={(e) => setEntryForm({ ...entryForm, content: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="jn-tags">
                Tags (comma-separated)
              </label>
              <input
                id="jn-tags"
                className="input"
                value={entryForm.tagsRaw}
                onChange={(e) => setEntryForm({ ...entryForm, tagsRaw: e.target.value })}
                placeholder="react, docmind, reflection"
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setEntryModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Note'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Confirm Removal"
        message={`Remove "${deleteTarget?.title}"?`}
        confirmLabel="Remove"
        danger
        busy={saving}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

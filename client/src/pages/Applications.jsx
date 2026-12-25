import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, errorMessage, parseBlobError } from '../api/client';
import { STATUSES, formatDate } from '../lib/format';
import StatusBadge from '../components/StatusBadge';

const SORT_LABELS = { newest: 'Newest first', oldest: 'Oldest first', deadline: 'Nearest deadline', company: 'Company A–Z' };

export default function Applications() {
  // Filters live in the URL (?q=…&status=…), so a filtered list can be bookmarked or refreshed.
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const status = params.get('status') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page')) || 1;

  const [search, setSearch] = useState(q);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setError('');
    api
      .get('/applications', { params: { q: q || undefined, status: status || undefined, sort, page, limit: 10 } })
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    // If the filters change before this request finishes, ignore its late answer.
    return () => {
      cancelled = true;
    };
  }, [q, status, sort, page]);

  // Changing a filter goes back to page 1.
  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries({ ...changes, page: changes.page ?? '' })) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
  }

  // The login token is a header, not a cookie, so a plain link can't download the file.
  // Fetch it through the api client instead and hand the result to the browser as a download.
  async function handleExport() {
    setExporting(true);
    setError('');
    try {
      const res = await api.get('/applications/export', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `applications-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Give the browser a moment to start the download before freeing the file.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(errorMessage(await parseBlobError(err)));
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete(app) {
    if (!window.confirm(`Delete ${app.company} – ${app.role}? This cannot be undone.`)) return;
    try {
      await api.delete(`/applications/${app._id}`);
      setData((d) => ({ ...d, items: d.items.filter((a) => a._id !== app._id), total: d.total - 1 }));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Applications</h1>
        <div className="page-actions">
          <button className="button secondary" onClick={handleExport} disabled={exporting}>
            {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          <Link className="button" to="/applications/new">
            + Add application
          </Link>
        </div>
      </div>

      <form
        className="filters card"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: search.trim() });
        }}
      >
        <input
          type="search"
          placeholder="Search company, role or location"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search"
        />
        <button className="button secondary">Search</button>
        <select value={status} onChange={(e) => update({ status: e.target.value })} aria-label="Status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort">
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </form>

      {error && <p className="alert">{error}</p>}
      {!data && !error && <p className="muted">Loading…</p>}

      {data && data.items.length === 0 && (
        <p className="card empty muted">
          {q || status ? 'No applications match these filters.' : 'No applications yet.'}
        </p>
      )}

      {data && data.items.length > 0 && (
        <>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Applied</th>
                  <th>Deadline</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.items.map((app) => (
                  <tr key={app._id}>
                    <td>
                      <strong>{app.company}</strong>
                      {app.location && <div className="muted small">{app.location}</div>}
                    </td>
                    <td>
                      {app.link ? (
                        <a href={app.link} target="_blank" rel="noreferrer">
                          {app.role}
                        </a>
                      ) : (
                        app.role
                      )}
                    </td>
                    <td>
                      <StatusBadge status={app.status} />
                    </td>
                    <td>{formatDate(app.appliedOn) || '—'}</td>
                    <td>{formatDate(app.deadline) || '—'}</td>
                    <td className="row-actions">
                      <Link to={`/applications/${app._id}/edit`}>Edit</Link>
                      <button className="link-button danger" onClick={() => handleDelete(app)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span className="muted">
              {data.total} application{data.total === 1 ? '' : 's'} · page {data.page} of {data.pages}
            </span>
            <button className="button secondary" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>
              Previous
            </button>
            <button
              className="button secondary"
              disabled={page >= data.pages}
              onClick={() => update({ page: page + 1 })}
            >
              Next
            </button>
          </div>
        </>
      )}
    </>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import { STATUSES, dueLabel, formatDate } from '../lib/format';
import StatusBadge from '../components/StatusBadge';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/applications/stats')
      .then((res) => setStats(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <p className="alert">{error}</p>;
  if (!stats) return <p className="muted">Loading…</p>;

  if (stats.total === 0) {
    return (
      <section className="card empty">
        <h2>No applications yet</h2>
        <p className="muted">Add your first internship application to see your progress here.</p>
        <Link className="button" to="/applications/new">
          Add an application
        </Link>
      </section>
    );
  }

  const active = stats.total - stats.byStatus.Rejected - stats.byStatus.Offer;

  return (
    <>
      <h1>Dashboard</h1>
      <section className="stats">
        <div className="stat card">
          <span className="stat-number">{stats.total}</span>
          <span className="muted">Total</span>
        </div>
        <div className="stat card">
          <span className="stat-number">{active}</span>
          <span className="muted">In progress</span>
        </div>
        <div className="stat card">
          <span className="stat-number">{stats.byStatus.Interview}</span>
          <span className="muted">Interviews</span>
        </div>
        <div className="stat card">
          <span className="stat-number">{stats.byStatus.Offer}</span>
          <span className="muted">Offers</span>
        </div>
      </section>

      <div className="grid-2 dashboard-grid">
        <section className="card">
          <h2>By status</h2>
          <ul className="status-bars">
            {STATUSES.map((status) => (
              <li key={status}>
                <Link to={`/applications?status=${status}`}>
                  <StatusBadge status={status} />
                </Link>
                <div className="bar">
                  <div
                    className={`bar-fill badge-${status.toLowerCase()}`}
                    style={{ width: `${(stats.byStatus[status] / stats.total) * 100}%` }}
                  />
                </div>
                <span className="count">{stats.byStatus[status]}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2>Deadlines in the next 7 days</h2>
          {stats.upcoming.length === 0 ? (
            <p className="muted">Nothing due this week.</p>
          ) : (
            <ul className="deadlines">
              {stats.upcoming.map((app) => (
                <li key={app._id}>
                  <Link to={`/applications/${app._id}/edit`}>
                    <strong>{app.company}</strong> · {app.role}
                  </Link>
                  <span className="muted">
                    {formatDate(app.deadline)} · <b>{dueLabel(app.deadline)}</b>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

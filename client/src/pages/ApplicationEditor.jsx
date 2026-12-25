import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import ApplicationForm from '../components/ApplicationForm';

// /applications/new  -> creates an application
// /applications/:id/edit -> loads one and saves changes
export default function ApplicationEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [initial, setInitial] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    api
      .get(`/applications/${id}`)
      .then((res) => setInitial(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  async function save(values) {
    if (id) await api.patch(`/applications/${id}`, values);
    else await api.post('/applications', values);
    navigate('/applications');
  }

  if (error) return <p className="alert">{error}</p>;
  if (id && !initial) return <p className="muted">Loading…</p>;

  return (
    <>
      <h1>{id ? 'Edit application' : 'Add application'}</h1>
      <ApplicationForm
        key={id || 'new'}
        initial={initial}
        submitLabel={id ? 'Save changes' : 'Add application'}
        onSubmit={save}
        onCancel={() => navigate(-1)}
      />
    </>
  );
}

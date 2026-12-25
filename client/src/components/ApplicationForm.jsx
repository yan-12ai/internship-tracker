import { useState } from 'react';
import { STATUSES, toInputDate } from '../lib/format';
import { errorMessage, fieldErrors } from '../api/client';

const EMPTY = {
  company: '',
  role: '',
  location: '',
  status: 'Applied',
  appliedOn: '',
  deadline: '',
  link: '',
  stipend: '',
  notes: '',
};

// Used by both the "Add" and "Edit" pages. onSubmit receives the form values and saves them.
export default function ApplicationForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() =>
    initial
      ? { ...EMPTY, ...initial, appliedOn: toInputDate(initial.appliedOn), deadline: toInputDate(initial.deadline) }
      : EMPTY,
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));

  // A quick check in the browser for the two required fields.
  // The server checks everything again, because a browser check can be bypassed.
  function checkRequired() {
    const found = {};
    if (!values.company.trim()) found.company = 'Company is required';
    if (!values.role.trim()) found.role = 'Role is required';
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = checkRequired();
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      // Only the form's own fields are sent, not _id, user or timestamps.
      const payload = Object.fromEntries(Object.keys(EMPTY).map((key) => [key, values[key] ?? '']));
      await onSubmit(payload);
    } catch (error) {
      setErrors(fieldErrors(error));
      setFormError(errorMessage(error));
      setSaving(false);
    }
  }

  const field = (name, label, input) => (
    <label className={errors[name] ? 'field has-error' : 'field'}>
      <span>{label}</span>
      {input}
      {errors[name] && <small className="error-text">{errors[name]}</small>}
    </label>
  );

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      {formError && <p className="alert">{formError}</p>}
      <div className="grid-2">
        {field('company', 'Company *', <input value={values.company} onChange={set('company')} autoFocus />)}
        {field('role', 'Role *', <input value={values.role} onChange={set('role')} />)}
        {field('location', 'Location', <input value={values.location} onChange={set('location')} placeholder="Remote, Pune…" />)}
        {field(
          'status',
          'Status',
          <select value={values.status} onChange={set('status')}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>,
        )}
        {field('appliedOn', 'Applied on', <input type="date" value={values.appliedOn} onChange={set('appliedOn')} />)}
        {field('deadline', 'Next deadline', <input type="date" value={values.deadline} onChange={set('deadline')} />)}
        {field('link', 'Job link', <input value={values.link} onChange={set('link')} placeholder="https://…" />)}
        {field('stipend', 'Stipend', <input value={values.stipend} onChange={set('stipend')} placeholder="₹20,000/month" />)}
      </div>
      {field('notes', 'Notes', <textarea rows={4} value={values.notes} onChange={set('notes')} />)}
      <div className="actions">
        {onCancel && (
          <button type="button" className="button secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="button" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}

import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { errorMessage, fieldErrors } from '../api/client';

// One component for both the login and the sign-up page; `mode` decides which.
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  // The page the user originally asked for (set by ProtectedRoute), or the dashboard.
  const destination = location.state?.from || '/';

  // Once logged in (including right after this form succeeds), leave the login page.
  if (user) return <Navigate to={destination} replace />;

  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      if (isRegister) await register(values.name, values.email, values.password);
      else await login(values.email, values.password);
      navigate(destination, { replace: true });
    } catch (error) {
      setErrors(fieldErrors(error));
      setFormError(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <h1>📋 Internship Tracker</h1>
        <p className="muted">{isRegister ? 'Create an account to track your applications.' : 'Log in to your account.'}</p>
        {formError && <p className="alert">{formError}</p>}
        {isRegister && (
          <label className="field">
            <span>Name</span>
            <input value={values.name} onChange={set('name')} autoComplete="name" />
            {errors.name && <small className="error-text">{errors.name}</small>}
          </label>
        )}
        <label className="field">
          <span>Email</span>
          <input type="email" value={values.email} onChange={set('email')} autoComplete="email" />
          {errors.email && <small className="error-text">{errors.email}</small>}
        </label>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            value={values.password}
            onChange={set('password')}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
          {errors.password && <small className="error-text">{errors.password}</small>}
          {isRegister && !errors.password && <small className="muted">At least 8 characters</small>}
        </label>
        <button className="button full" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
        </button>
        <p className="muted center">
          {isRegister ? (
            <>
              Already have an account? <Link to="/login">Log in</Link>
            </>
          ) : (
            <>
              New here? <Link to="/register">Create an account</Link>
            </>
          )}
        </p>
      </form>
    </div>
  );
}

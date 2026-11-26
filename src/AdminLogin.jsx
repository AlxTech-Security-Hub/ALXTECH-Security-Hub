
import { useState } from 'react';
import { LockKeyhole, User, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import './AdminLogin.css';

const API_URL = 'http://localhost:5000/api';

function AdminLogin({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/admin/login`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Login failed. Check your details.');
      }

      onLogin(result.admin);
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <div className="login-logo-icon">
            <ShieldCheck size={31} />
          </div>
          <h1>ALX<span>TECH</span></h1>
          <p>SECURITY HUB</p>
        </div>

        <div className="login-heading">
          <h2>Administrator Login</h2>
          <p>Sign in to access your security management dashboard.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="admin-username">Username</label>
          <div className="login-input">
            <User size={18} />
            <input
              id="admin-username"
              type="text"
              placeholder="Enter your username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <label htmlFor="admin-password">Password</label>
          <div className="login-input">
            <LockKeyhole size={18} />
            <input
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {error && <div className="login-error">{error}</div>}

          <button className="login-submit" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In Securely'}
          </button>
        </form>

        <div className="login-security-note">
          <LockKeyhole size={15} />
          <span>Protected administrator access</span>
        </div>

        <footer>© {new Date().getFullYear()} ALXTECH. All rights reserved.</footer>
      </section>
    </main>
  );
}

export default AdminLogin;

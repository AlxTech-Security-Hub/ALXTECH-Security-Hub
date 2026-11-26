
import { useState } from 'react';
import { LockKeyhole, ShieldCheck, User } from 'lucide-react';

const API_URL = 'http://localhost:5000/api';

export default function AdminProfile({ admin, onLogout }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function changePassword(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');

    try {
      const response = await fetch(`${API_URL}/admin/change-password`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword })
      });

      const result = await response.json();

      if (response.status === 401 && result.message?.includes('session')) {
        onLogout();
        return;
      }

      if (!response.ok) {
        throw new Error(result.message || 'Password change failed.');
      }

      setMessage(result.message);
      setCurrentPassword('');
      setNewPassword('');

      // Password change clears the session; sign in again.
      setTimeout(() => onLogout(), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="settings-grid">
      <div className="dashboard-panel settings-panel">
        <div className="settings-icon"><User size={24} /></div>
        <h2>Administrator Profile</h2>
        <p>Username: <strong>{admin?.username}</strong></p>
        <p>Role: <strong>{admin?.role}</strong></p>
        <p>Account ID: <strong>#{admin?.id}</strong></p>
        <p><ShieldCheck size={16} /> Protected administrator account</p>
      </div>

      <div className="dashboard-panel settings-panel">
        <div className="settings-icon"><LockKeyhole size={24} /></div>
        <h2>Change Password</h2>
        <p>Enter your current password and choose a strong new one.</p>

        <form onSubmit={changePassword} style={{ display: 'grid', gap: 14 }}>
          <input
            type="password"
            placeholder="Current password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={e => setCurrentPassword(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="New password (12+ characters)"
            autoComplete="new-password"
            minLength={12}
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            required
          />

          <button className="primary-action" disabled={saving}>
            <LockKeyhole size={17} />
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        {message && <p className="success-message">{message}</p>}
        {error && <p className="error-message">{error}</p>}
      </div>
    </div>
  );
}


import { useEffect, useMemo, useState } from 'react';
import {
  Users, UserPlus, RefreshCw, Power,
  AlertCircle, CheckCircle2, Search, ShieldCheck
} from 'lucide-react';

const API_URL = 'http://localhost:5000/api';

export default function AdminManagement({ currentAdmin, onLogout }) {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('admin');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  async function loadAdmins() {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/admin/users`, {
        credentials: 'include'
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        onLogout?.();
        return;
      }

      if (!response.ok) {
        throw new Error(result.message || 'Unable to load administrators.');
      }

      setAdmins(Array.isArray(result.admins) ? result.admins : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdmins();
  }, []);

  const filteredAdmins = useMemo(() => {
    return admins.filter(admin => {
      const matchesSearch = admin.username
        ?.toLowerCase()
        .includes(search.trim().toLowerCase());

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && admin.is_active) ||
        (statusFilter === 'inactive' && !admin.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [admins, search, statusFilter]);

  async function createAdmin(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${API_URL}/admin/users`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, role })
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        onLogout?.();
        return;
      }

      if (!response.ok) {
        throw new Error(result.message || 'Unable to create administrator.');
      }

      setSuccess('Administrator created successfully.');
      setUsername('');
      setPassword('');
      setRole('admin');

      await loadAdmins();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function updateAdmin(id, changes) {
    setError('');
    setSuccess('');
    setUpdatingId(id);

    try {
      const response = await fetch(`${API_URL}/admin/users/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes)
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        onLogout?.();
        return;
      }

      if (!response.ok) {
        throw new Error(result.message || 'Unable to update administrator.');
      }

      setSuccess(result.message || 'Administrator updated successfully.');
      await loadAdmins();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  if (currentAdmin?.role !== 'super_admin') {
    return (
      <div className="dashboard-panel">
        <AlertCircle size={25} />
        <h2>Access Restricted</h2>
        <p>Only Super Admin can manage administrator accounts.</p>
      </div>
    );
  }

  return (
    <div className="admin-management">
      <div className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <h2><UserPlus size={20} /> Add New Administrator</h2>
            <p>Create an administrator account for ALXTECH Security Hub.</p>
          </div>
        </div>

        <form className="admin-create-form" onSubmit={createAdmin}>
          <input
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="Username"
            minLength={3}
            maxLength={80}
            pattern="[a-zA-Z0-9_-]+"
            title="Use letters, numbers, underscores or hyphens."
            required
          />

          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Strong password"
            minLength={12}
            maxLength={200}
            autoComplete="new-password"
            required
          />

          <select value={role} onChange={e => setRole(e.target.value)}>
            <option value="admin">Admin</option>
            <option value="super_admin">Super Admin</option>
          </select>

          <button className="primary-action" disabled={saving}>
            <UserPlus size={17} />
            {saving ? 'Creating...' : 'Create Admin'}
          </button>
        </form>

        <p className="admin-password-hint">
          Password must contain at least 12 characters, uppercase,
          lowercase, a number and a symbol.
        </p>
      </div>

      {error && (
        <div className="error-message">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="success-message">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      <div className="dashboard-panel">
        <div className="panel-heading admin-list-heading">
          <div>
            <h2><Users size={20} /> Administrator Accounts</h2>
            <p>Manage administrator roles and account access.</p>
          </div>

          <button
            className="secondary-action"
            onClick={loadAdmins}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <div className="admin-filters">
          <div className="admin-search">
            <Search size={18} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search username..."
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            aria-label="Filter administrators by status"
          >
            <option value="all">All Accounts</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {loading ? (
          <p>Loading administrators...</p>
        ) : filteredAdmins.length === 0 ? (
          <p className="admin-empty">
            No administrator accounts match your search.
          </p>
        ) : (
          <div className="requests-table-wrapper">
            <table className="requests-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Change Role</th>
                  <th>Account Access</th>
                </tr>
              </thead>

              <tbody>
                {filteredAdmins.map(item => {
                  const isCurrentAdmin = item.id === currentAdmin.id;

                  return (
                    <tr key={item.id}>
                      <td>#{item.id}</td>

                      <td>
                        <strong>{item.username}</strong>
                        {isCurrentAdmin && (
                          <small className="table-subtext">Your account</small>
                        )}
                      </td>

                      <td>
                        <span className="request-status completed">
                          {item.role === 'super_admin'
                            ? 'Super Admin'
                            : 'Admin'}
                        </span>
                      </td>

                      <td>
                        <span className={`request-status ${
                          item.is_active ? 'completed' : 'cancelled'
                        }`}>
                          {item.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td>
                        <select
                          value={item.role}
                          disabled={isCurrentAdmin || updatingId === item.id}
                          onChange={e => {
                            const nextRole = e.target.value;

                            if (nextRole === item.role) return;

                            if (window.confirm(
                              `Change ${item.username}'s role to ${
                                nextRole === 'super_admin' ? 'Super Admin' : 'Admin'
                              }?`
                            )) {
                              updateAdmin(item.id, { role: nextRole });
                            }
                          }}
                        >
                          <option value="admin">Admin</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                      </td>

                      <td>
                        <button
                          className="secondary-action"
                          disabled={isCurrentAdmin || updatingId === item.id}
                          onClick={() => {
                            const nextStatus = !item.is_active;

                            if (window.confirm(
                              `${nextStatus ? 'Activate' : 'Deactivate'} ${item.username}?`
                            )) {
                              updateAdmin(item.id, {
                                is_active: nextStatus
                              });
                            }
                          }}
                        >
                          <Power size={16} />
                          {updatingId === item.id
                            ? 'Updating...'
                            : item.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="admin-count">
          Showing {filteredAdmins.length} of {admins.length} administrators
        </p>
      </div>
    </div>
  );
}
